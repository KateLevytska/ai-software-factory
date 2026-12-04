// One role's filesystem view: its product layer and read-only task references.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { AgentRole } from '../../../../../packages/contracts/src/index.ts';
import { readStackProfile } from '../../quality/gate-config.ts';
import { parseYaml } from '../../quality/yaml-lite.ts';
import { canonicalPath, isWithin } from '../file-scope.ts';
import type { AgentRunRequest } from '../provider.ts';
import type { SdkOptions } from './sdk.ts';
import { listSecretHomePaths } from './session-env.ts';

const REVIEWED_ROLE: Readonly<Partial<Record<AgentRole, AgentRole>>> = {
  [AgentRole.FrontendReviewer]: AgentRole.FrontendAgent,
  [AgentRole.BackendReviewer]: AgentRole.BackendAgent,
  [AgentRole.QaReviewer]: AgentRole.QaAgent,
};
const CONFIG_FILES = [
  'package.json',
  'package-lock.json',
  'eslint.config.js',
  'eslint.config.mjs',
  'eslint-rules.cjs',
  '.prettierrc',
  'tsconfig.json',
];
const SINGLE_QA_PROJECT: Readonly<Record<string, readonly string[]>> = {
  'API acceptance suite': ['api'],
  'User journey': ['e2e'],
  'Role sessions': ['sessions'],
};
const TOOLING = [
  'tools',
  'packages',
  'factory/core/checks',
  'apps/orchestrator/src/quality',
  'node_modules',
  'package.json',
  // The executor's own check (tools/check-task.ts) loads these too: Node reads the package's
  // package.json for its module type, and the gates import the result's shape (run-8: all 60
  // self-checks of the frontend and backend agents failed on reading this package.json).
  'apps/orchestrator/package.json',
  'apps/orchestrator/src/runtime/provider.ts',
  'apps/orchestrator/src/runtime/agent-values.ts',
];
/** The role's own result contract and gates, which its self-check validates against. */
const ROLE_CHECK_FILES = ['io-contract.json', 'validation.yaml'];

/** What the sandbox lets the role's commands read of the Factory: the tooling and its own checks. */
function listToolingPaths(factoryRoot: string, role: AgentRole): string[] {
  const own = ROLE_CHECK_FILES.map(file => join('factory/core/agents', role, file));
  return [...TOOLING, ...own]
    .map(path => join(factoryRoot, path))
    .filter(existsSync)
    .map(canonicalPath);
}
const CACHES = ['.vite', '.vite-temp', '.cache'];
/** Roles that launch Playwright's Chromium (run-4, case 41). */
const BROWSER_ROLES: ReadonlySet<AgentRole> = new Set([AgentRole.QaAgent, AgentRole.QaReviewer]);
/** macOS Seatbelt: Chromium looks up its own Mach services at launch. */
const BROWSER_MACH_SERVICES: readonly string[] = ['org.chromium.Chromium.*'];

export interface RoleAccess {
  readonly cwd: string;
  readonly readRoots: readonly string[];
  readonly writeRoots: readonly string[];
  readonly protectedPaths: readonly string[];
  readonly executables: readonly string[];
  readonly qaProjects?: readonly string[];
  readonly sandbox: NonNullable<SdkOptions['sandbox']>;
}

interface RoleAccessOptions {
  readonly request: AgentRunRequest;
  readonly root: string;
  readonly factoryRoot: string;
  readonly domain: string;
  readonly layerRoots: Readonly<Partial<Record<AgentRole, string>>>;
  readonly writeRoots: readonly string[];
}

interface ProductScope {
  readonly root: string;
  readonly cwd: string;
  readonly layer: string | undefined;
  readonly writes: readonly string[];
}

type ScopeFiles = Pick<RoleAccess, 'readRoots' | 'protectedPaths' | 'executables'>;

/** A worktree has a .git file: Git also needs its read-only gitdir and common object store. */
function gitReadRoots(root: string): string[] {
  const dotGit = join(root, '.git');
  if (!existsSync(dotGit)) return [];
  if (!statSync(dotGit).isFile()) return [canonicalPath(dotGit)];
  const value = /^gitdir: (.+)$/m.exec(readFileSync(dotGit, 'utf8'))?.[1];
  if (!value) return [canonicalPath(dotGit)];
  const gitDir = canonicalPath(resolve(root, value));
  const roots = [canonicalPath(dotGit), gitDir];
  const common = join(gitDir, 'commondir');
  if (existsSync(common))
    roots.push(canonicalPath(resolve(gitDir, readFileSync(common, 'utf8').trim())));
  return roots;
}

function buildProductScope(options: RoleAccessOptions): ProductScope {
  const { request } = options;
  const root = canonicalPath(options.root);
  const owner = REVIEWED_ROLE[request.role] ?? request.reviewOf?.task.role ?? request.role;
  const layer = options.layerRoots[owner];
  const writes = options.writeRoots.map(path => canonicalPath(resolve(root, path)));
  if (writes.some(path => !isWithin(path, root)))
    throw new Error('Role write scope escapes its product repository');
  // The SDK's implicit writable cwd must be owned, not the whole repository.
  const preferred = layer ? resolve(root, layer) : writes[0];
  if (preferred && writes.some(path => isWithin(preferred, path)))
    mkdirSync(preferred, { recursive: true });
  const cwd = preferred && existsSync(preferred) ? canonicalPath(preferred) : root;
  return { root, cwd, layer, writes };
}

function dependencyRoots(scope: ProductScope): string[] {
  const paths = [join(scope.root, 'node_modules')];
  if (scope.layer) paths.push(join(scope.root, scope.layer, 'node_modules'));
  return paths.filter(existsSync).map(canonicalPath);
}

/**
 * The installed library of each stack in the role's context: a role without that layer (the
 * designer) reads the library's own parts with the stack's checks (`run.mjs --pt`).
 */
function libraryRoots(root: string, profiles: readonly { readonly root: string }[]): string[] {
  return profiles
    .map(profile => join(root, profile.root, 'node_modules'))
    .filter(existsSync)
    .map(canonicalPath);
}

function generatedPaths(factoryRoot: string, id: string): string[] {
  const doc = parseYaml(
    readFileSync(join(factoryRoot, 'factory/stacks', id, 'stack.yaml'), 'utf8')
  ) as Record<string, unknown>;
  const generated = (doc['paths'] as Record<string, unknown> | undefined)?.['generatedApi'];
  return typeof generated === 'string' ? [generated] : [];
}

function buildScopeFiles(options: RoleAccessOptions, scope: ProductScope): ScopeFiles {
  const { request } = options;
  const { root, layer, writes } = scope;
  const factoryRoot = canonicalPath(options.factoryRoot);
  const references = request.context.sources.flatMap(source =>
    source.file ? [canonicalPath(source.file)] : []
  );
  const artifacts = request.context.sources
    .filter(source => source.layer === 'artifact')
    .map(source => canonicalPath(resolve(root, source.ref.split('@')[0] ?? '')))
    .filter(path => isWithin(path, root) && path !== root);
  const stacksRoot = join(factoryRoot, 'factory/stacks');
  const stackIds = [
    ...new Set(
      references
        .filter(path => isWithin(path, stacksRoot))
        .map(path => relative(stacksRoot, path).split('/')[0])
        .filter(Boolean)
    ),
  ];
  const stackDirs = stackIds.map(id => join(stacksRoot, id));
  const profiles = stackIds.map(id => readStackProfile(factoryRoot, id));
  const protectedPaths = [
    join(root, '.git'),
    ...writes.flatMap(path => CONFIG_FILES.map(name => join(path, name))),
    ...profiles.flatMap(profile =>
      profile.protectedFiles.map(file => join(root, profile.root, file))
    ),
    ...stackIds.flatMap(id => generatedPaths(factoryRoot, id).map(path => resolve(root, path))),
  ].map(canonicalPath);
  const invariants = join(factoryRoot, 'factory/domains', options.domain, 'invariants.md');
  const needsRules =
    request.task.domainRules.length || request.related.some(task => task.domainRules.length);
  // Every role reads the whole product repository (run-4, decision 18:45): QA cites the executor's
  // own tests for criteria no black-box test can see (case 9), and every role reads the backlog
  // (TODO(<task id>), case 18). Writes stay in the role's layer; the Factory itself stays hidden.
  const candidates = [
    ...new Set(
      [
        root,
        ...(layer ? [resolve(root, layer)] : []),
        ...writes,
        ...dependencyRoots(scope),
        ...libraryRoots(root, profiles),
        ...artifacts,
        ...references,
        ...stackDirs,
        ...(needsRules ? [invariants] : []),
      ].map(canonicalPath)
    ),
  ];
  const readRoots = candidates.filter(
    path => !candidates.some(other => other !== path && isWithin(path, other))
  );
  const executables = stackDirs
    .flatMap(path => ['scaffold/cli.mjs', 'checks/run.mjs'].map(file => join(path, file)))
    .filter(existsSync);
  return { readRoots, protectedPaths, executables };
}

/** The Factory's root, which the sandbox hides, and the paths of it the role's commands may read. */
interface FactoryReads {
  readonly root: string;
  readonly tooling: readonly string[];
}

function buildSandbox(
  scope: ProductScope,
  files: ScopeFiles,
  factory: FactoryReads
): NonNullable<SdkOptions['sandbox']> {
  const { root, writes } = scope;
  const dependencies = dependencyRoots(scope);
  const { tooling } = factory;
  const gitRoots = gitReadRoots(root);
  const cachePaths = dependencies.flatMap(path => CACHES.map(name => join(path, name)));
  const runtimeReads = [...files.readRoots, ...dependencies, ...tooling, ...gitRoots];
  const children = readdirSync(root).map(name => join(root, name));
  const denyRead = children.filter(path => !runtimeReads.some(allowed => isWithin(path, allowed)));
  const denyWrite = [
    ...files.protectedPaths,
    ...gitRoots,
    ...children.filter(
      path =>
        !dependencies.includes(canonicalPath(path)) &&
        !writes.some(allowed => isWithin(path, allowed) || isWithin(allowed, path))
    ),
    ...(writes.length ? [] : [root]),
  ].map(canonicalPath);
  return {
    enabled: true,
    failIfUnavailable: true,
    allowUnsandboxedCommands: false,
    autoAllowBashIfSandboxed: false,
    filesystem: {
      // The secrets of the home folder (S-3): keys, tokens and shell history, never a command's.
      denyRead: [
        ...new Set([
          canonicalPath(factory.root),
          ...denyRead.map(canonicalPath),
          ...listSecretHomePaths(),
        ]),
      ],
      allowRead: [...new Set(runtimeReads)],
      allowWrite: writes.length ? [...writes, ...cachePaths] : [],
      denyWrite: [...new Set(denyWrite)],
    },
    network: {
      allowedDomains: ['localhost', '127.0.0.1', '::1'],
      strictAllowlist: true,
      allowLocalBinding: true,
    },
  };
}

/**
 * QA launches Chromium, which under macOS Seatbelt both looks up and *registers* its Mach services
 * (`bootstrap_check_in` MachPortRendezvousServer, Seatbelt `mach-register`). No sandbox setting
 * allows the registration, and QA launches the browser from any command (`npx playwright`, a
 * `node -e` probe), so the QA roles work without the OS sandbox (run-5, case 2). The PreToolUse
 * policy still judges every call: reads and writes within the product, network to API_URL and
 * BASE_URL only.
 */
function allowBrowserLaunch(
  sandbox: NonNullable<SdkOptions['sandbox']>,
  role: AgentRole
): NonNullable<SdkOptions['sandbox']> {
  if (!BROWSER_ROLES.has(role)) return sandbox;
  return {
    ...sandbox,
    enabled: false,
    network: { ...sandbox.network, allowMachLookup: [...BROWSER_MACH_SERVICES] },
  };
}

export function buildRoleAccess(options: RoleAccessOptions): RoleAccess {
  const scope = buildProductScope(options);
  const files = buildScopeFiles(options, scope);
  const qaProjects = SINGLE_QA_PROJECT[options.request.task.kind] ?? ['api', 'e2e'];
  return {
    cwd: scope.cwd,
    writeRoots: scope.writes,
    ...files,
    ...(options.request.role === AgentRole.QaAgent ? { qaProjects } : {}),
    sandbox: allowBrowserLaunch(
      buildSandbox(scope, files, {
        root: options.factoryRoot,
        tooling: listToolingPaths(options.factoryRoot, options.request.role),
      }),
      options.request.role
    ),
  };
}
