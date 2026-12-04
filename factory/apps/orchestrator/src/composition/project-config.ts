// The Project layer (thesis 2.3.3): which stack profile serves which role (project.yaml →
// stackProfiles), which stack-independent roles the project uses (→ agents), its domain package
// and where its API contract lives.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AgentRole } from '../../../../packages/contracts/src/index.ts';
import { parseYaml, type YamlValue } from '../quality/yaml-lite.ts';
import { FACTORY_ROOT } from './factory-root.ts';

export interface ProjectConfig {
  /** role → stack profile id, from project.yaml → stackProfiles (only profiles that exist). */
  readonly stacks: Partial<Record<AgentRole, string>>;
  /** Stack-independent roles the project uses (project.yaml → agents). */
  readonly agents: readonly AgentRole[];
  readonly domain: string;
  readonly contract: string;
}

type YamlMap = Record<string, YamlValue>;

/** The executor role of each layer a stack profile builds. */
const LAYER_ROLES: Readonly<Record<string, AgentRole>> = {
  frontend: AgentRole.FrontendAgent,
  backend: AgentRole.BackendAgent,
  qa: AgentRole.QaAgent,
};
const CORE_ROLES: ReadonlySet<string> = new Set([
  AgentRole.ProductAnalyst,
  AgentRole.SolutionArchitect,
  AgentRole.Designer,
  AgentRole.ReviewAgent,
  AgentRole.FrontendReviewer,
  AgentRole.BackendReviewer,
  AgentRole.QaReviewer,
]);
const DEFAULT_DOMAIN = 'booking';
const DEFAULT_CONTRACT = 'contracts/openapi.yaml';
/** `angular-primeng@1` → `angular-primeng`. */
const VERSION_SEPARATOR = '@';

const asMap = (value: YamlValue | undefined): YamlMap => (value ?? {}) as YamlMap;
const isCoreRole = (role: string): role is AgentRole => CORE_ROLES.has(role);
const hasStack = (id: string): boolean =>
  existsSync(join(FACTORY_ROOT, 'factory', 'stacks', id, 'stack.yaml'));

/** The stack profile of each executor role, when it exists in the Factory. */
function readStacks(profiles: YamlMap): Partial<Record<AgentRole, string>> {
  const entries = Object.entries(profiles)
    .map(
      ([layer, ref]) => [LAYER_ROLES[layer], String(ref).split(VERSION_SEPARATOR)[0] ?? ''] as const
    )
    .filter(
      (entry): entry is readonly [AgentRole, string] => entry[0] !== undefined && hasStack(entry[1])
    );
  return Object.fromEntries(entries);
}

/** Reads the Project layer: which stack profile serves which role (thesis 2.3.3). */
export function readProjectConfig(project: string): ProjectConfig {
  const file = join(FACTORY_ROOT, 'factory', 'projects', project, 'project.yaml');
  const doc = asMap(parseYaml(readFileSync(file, 'utf8')));
  const agents = Array.isArray(doc['agents']) ? doc['agents'].map(String).filter(isCoreRole) : [];
  return {
    stacks: readStacks(asMap(doc['stackProfiles'])),
    agents,
    domain: String(asMap(doc['domain'])['id'] ?? DEFAULT_DOMAIN),
    contract: String(asMap(doc['repository'])['contract'] ?? DEFAULT_CONTRACT),
  };
}
