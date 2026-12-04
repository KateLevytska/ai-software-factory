// Reads the gate definitions of a role (validation.yaml) and the stack profile
// they refer to (stack.yaml), and resolves ${…} placeholders into commands.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentRole } from '../../../../packages/contracts/src/index.ts';
import { parseYaml, type YamlValue } from './yaml-lite.ts';
import { quoteShellPath } from '../../../../tools/shell-path.mjs';

/** What a gate does (validation.yaml → gates[].kind). */
export enum GateKind {
  Schema = 'schema',
  Command = 'command',
  Coverage = 'coverage',
  Trace = 'trace',
  Diff = 'diff',
  Suite = 'suite',
  Defects = 'defects',
  Consistency = 'consistency',
}

export const GATE_KINDS: readonly GateKind[] = Object.values(GateKind);

/** Gates the Quality Service knows by id: it judges them itself or treats them specially. */
export enum GateId {
  OutputContract = 'output-contract',
  Conventions = 'conventions',
  AcTrace = 'ac-trace',
  DomainTrace = 'domain-trace',
  VerificationTrace = 'verification-trace',
  SpecCompleteness = 'spec-completeness',
  AcTestability = 'ac-testability',
  BacklogGraph = 'backlog-graph',
  ImpactBacklog = 'impact-backlog',
  BacklogCoverage = 'backlog-coverage',
  ContractCoverage = 'contract-coverage',
  RuleEnforcement = 'rule-enforcement',
  ReviewEvidence = 'review-evidence',
  BrandAssets = 'brand-assets',
  /** Screen design: every link of a mockup leads to a mockup, a state or a file (run-8). */
  MockupLinks = 'mockup-links',
  /** Design system, Screen design: only the theme's classes and the design system's components. */
  MockupMarkup = 'mockup-markup',
  /** Design system, Screen design: no block of markup drawn twice instead of a component. */
  MockupDuplicates = 'mockup-duplicates',
  /** Brand variants: three variants of one item of the brand card (run-8 BUG-38). */
  BrandVariants = 'brand-variants',
  QuestionScope = 'question-scope',
}

export interface GateDefinition {
  readonly id: string;
  readonly kind: GateKind;
  readonly description: string;
  readonly blocking: boolean;
  /** Resolved shell command for kind=command. */
  readonly command?: string;
  /** QA after a fix: the suite runs only the tests with these titles (`--grep`). */
  readonly narrowedTo?: readonly string[];
  /**
   * QA of a task: the suite runs only the tests whose titles start with these task ids (owner,
   * 01.12: the whole e2e project, 661 tests and 10 min per task, ran mostly other tasks' tests).
   */
  readonly narrowedToTasks?: readonly string[];
  /** Resolved numeric threshold for kind=coverage (percent of lines). */
  readonly threshold?: number;
  /** Gates that must have passed for this one to run; otherwise it is skipped. */
  readonly needs: readonly string[];
  /** kind=suite: JUnit report the command writes, relative to the layer root. */
  readonly report?: string;
  /** Task kinds the gate applies to; absent = every task of the role. */
  readonly kinds?: readonly string[];
}

export interface RoleValidation {
  readonly role: AgentRole;
  readonly gates: readonly GateDefinition[];
  readonly maxAutoRework: number;
  /** A run that passes Q_auto goes to the review agent (Q_agent) before DONE (Task.review overrides). */
  readonly review: boolean;
  /** Roles without a stack profile: repository-relative roots their runs may change (empty = read-only). */
  readonly scopeRoots?: readonly string[];
}

export interface StackProfile {
  readonly id: string;
  /** frontend | backend: which part of the product this profile builds. */
  readonly layer: string;
  /** Repository-relative root of this layer, e.g. "frontend". */
  readonly root: string;
  /** Skill that maps kinds of work to skills (fe-skill-index, be-skill-index). */
  readonly skillIndex: string;
  readonly commands: Readonly<Record<string, string>>;
  readonly qualityGates: Readonly<Record<string, number>>;
  /** Test files, matched against repository-relative paths. */
  readonly testFilePattern: RegExp;
  /** Files the coverage gate measures, matched against layer-root-relative paths. */
  readonly coverageInclude: RegExp;
  /** Files the test runner leaves out of coverage (vitest.config.ts → coverage.exclude): never measured. */
  readonly coverageExclude: readonly RegExp[];
  /** Layer-root-relative files the agent must not change. */
  readonly protectedFiles: readonly string[];
}

/** Values of ${…} placeholders: the Factory, the stack profile and the project. */
export interface PlaceholderValues {
  readonly factoryRoot: string;
  readonly stack: StackProfile;
  readonly project?: Readonly<Record<string, string>>;
}

const DEFAULT_LAYER = 'frontend';
export const BACKEND_LAYER = 'backend';
const DEFAULT_MAX_AUTO_REWORK = 2;
const DEFAULT_TEST_FILES = '\\.spec\\.ts$';
const ANY_FILE = '.*';
const PLACEHOLDER = /\$\{([\w.]+)\}/g;
/** Without validation.yaml a role is judged by its output contract alone. */
const CONTRACT_ONLY: readonly GateDefinition[] = [
  {
    id: GateId.OutputContract,
    kind: GateKind.Schema,
    description: 'output contract',
    blocking: true,
    needs: [],
  },
];

/** The gates that apply to a task of this kind; with `only`, just the gates of those kinds. */
export const selectGates = (
  validation: RoleValidation,
  kind: string,
  only?: readonly GateKind[]
): readonly GateDefinition[] =>
  validation.gates.filter(
    gate =>
      (!gate.kinds || gate.kinds.some(text => text.toLowerCase() === kind.toLowerCase())) &&
      (!only || only.includes(gate.kind))
  );

const asMap = (value: YamlValue | undefined): Record<string, YamlValue> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};

const asList = (value: YamlValue | undefined): YamlValue[] => {
  if (Array.isArray(value)) return value;
  return value === undefined || value === null ? [] : [value];
};

const isPresent = (value: YamlValue | undefined): value is YamlValue =>
  value !== undefined && value !== null;

const readNumbers = (value: YamlValue | undefined): Record<string, number> =>
  Object.fromEntries(
    Object.entries(asMap(value)).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number'
    )
  );

export function readStackProfile(factoryRoot: string, stack: string): StackProfile {
  const doc = asMap(
    parseYaml(readFileSync(join(factoryRoot, 'factory', 'stacks', stack, 'stack.yaml'), 'utf8'))
  );
  const paths = asMap(doc['paths']);
  const layer = String(doc['layer'] ?? DEFAULT_LAYER);
  return {
    id: String(doc['id'] ?? stack),
    layer,
    root: String(paths['root'] ?? '.'),
    skillIndex: String(doc['skillIndex'] ?? `${layer === BACKEND_LAYER ? 'be' : 'fe'}-skill-index`),
    commands: Object.fromEntries(
      Object.entries(asMap(doc['commands'])).map(([key, value]) => [key, String(value)])
    ),
    qualityGates: readNumbers(doc['qualityGates']),
    testFilePattern: new RegExp(String(paths['testFilePattern'] ?? DEFAULT_TEST_FILES)),
    coverageInclude: new RegExp(String(paths['coverageInclude'] ?? ANY_FILE)),
    coverageExclude: asList(paths['coverageExclude']).map(value => new RegExp(String(value))),
    protectedFiles: asList(asMap(doc['scope'])['protected']).map(String),
  };
}

/** A path for a shell command: quoted when it contains spaces or shell characters ("Local Sites"). */
export { quoteShellPath };

type PlaceholderResolver = (name: string, values: PlaceholderValues) => string | undefined;

/** Placeholders by their first two parts: `${stack.commands.lint}` → `stack.commands` with name `lint`. */
const PLACEHOLDERS: Readonly<Record<string, PlaceholderResolver>> = {
  'factory.root': (_name, values) => quoteShellPath(values.factoryRoot),
  'stack.commands': (name, values) => {
    const command = values.stack.commands[name];
    return command === undefined ? undefined : interpolate(command, values);
  },
  'stack.qualityGates': (name, values) => {
    const threshold = values.stack.qualityGates[name];
    return threshold === undefined ? undefined : String(threshold);
  },
};

/** The value of one placeholder, or undefined when nothing provides it. */
function resolvePlaceholder(key: string, values: PlaceholderValues): string | undefined {
  const [scope = '', group = '', name = ''] = key.split('.');
  if (scope === 'project') {
    const value = values.project?.[group];
    return value === undefined ? undefined : quoteShellPath(value);
  }
  return PLACEHOLDERS[`${scope}.${group}`]?.(name, values);
}

/** Replaces ${stack.commands.x}, ${stack.qualityGates.x}, ${factory.root} and ${project.x}. */
export function interpolate(text: string, values: PlaceholderValues): string {
  return text.replace(PLACEHOLDER, (whole, key: string) => {
    const value = resolvePlaceholder(key, values);
    if (value !== undefined) return value;
    // Without project values (scripted gates) the command is never run: keep the placeholder visible.
    if (key.startsWith('project.') && !values.project) return whole;
    throw new Error(`unresolved placeholder ${whole}`);
  });
}

const isGateKind = (value: string): value is GateKind =>
  (GATE_KINDS as readonly string[]).includes(value);

/** Reads one gate of validation.yaml, resolving its command and threshold against the stack. */
class GateReader {
  private readonly role: AgentRole;
  private readonly values: PlaceholderValues | null;

  constructor(role: AgentRole, values: PlaceholderValues | null) {
    this.role = role;
    this.values = values;
  }

  readGate(entry: YamlValue, index: number): GateDefinition {
    const gate = asMap(entry);
    const id = String(gate['id'] ?? `gate-${index + 1}`);
    const kind = String(gate['kind']);
    if (!isGateKind(kind))
      throw new Error(`${this.role}/validation.yaml: gate ${id} has unknown kind ${kind}`);
    const threshold = this.resolve(gate['threshold']);
    const command = this.resolve(gate['command']);
    return {
      ...(Array.isArray(gate['kinds']) ? { kinds: gate['kinds'].map(String) } : {}),
      id,
      kind,
      description: String(gate['description'] ?? id),
      blocking: gate['blocking'] !== false,
      needs: asList(gate['needs']).map(String),
      ...(isPresent(gate['report']) ? { report: String(gate['report']) } : {}),
      ...(gate['command'] !== undefined ? { command } : {}),
      ...(threshold !== undefined ? { threshold: Number(threshold) } : {}),
    };
  }

  private resolve(value: YamlValue | undefined): string | undefined {
    if (!isPresent(value)) return undefined;
    return this.values ? interpolate(String(value), this.values) : String(value);
  }
}

/** Where a role's gates come from and what their placeholders resolve to. */
export interface ValidationSource {
  readonly factoryRoot: string;
  readonly role: AgentRole;
  /** The stack profile its commands run in (null: a role without a stack). */
  readonly stack: StackProfile | null;
  readonly project?: Readonly<Record<string, string>>;
}

export function readRoleValidation(source: ValidationSource): RoleValidation {
  const { factoryRoot, role, stack, project } = source;
  const file = join(factoryRoot, 'factory', 'core', 'agents', role, 'validation.yaml');
  if (!existsSync(file))
    return { role, maxAutoRework: DEFAULT_MAX_AUTO_REWORK, review: false, gates: CONTRACT_ONLY };
  const doc = asMap(parseYaml(readFileSync(file, 'utf8')));
  const reader = new GateReader(
    role,
    stack ? { factoryRoot, stack, ...(project ? { project } : {}) } : null
  );
  const scope = asMap(doc['scope']);
  return {
    role,
    gates: (Array.isArray(doc['gates']) ? doc['gates'] : []).map((entry, index) =>
      reader.readGate(entry, index)
    ),
    maxAutoRework: Number(asMap(doc['onFailure'])['maxAutoRework'] ?? DEFAULT_MAX_AUTO_REWORK),
    review: doc['review'] === true,
    ...(Array.isArray(scope['roots']) ? { scopeRoots: scope['roots'].map(String) } : {}),
  };
}
