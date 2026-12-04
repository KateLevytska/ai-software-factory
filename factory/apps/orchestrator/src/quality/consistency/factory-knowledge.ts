// The Factory's own knowledge the consistency gates check against: the rules of the domain
// package, the kinds of work of each stack profile and the ids of its conventions.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readStackProfile } from '../gate-config.ts';

export interface DomainRuleInfo {
  readonly id: string;
  readonly title: string;
  /** "Applies to" names the server: the backend must enforce it. */
  readonly server: boolean;
  /** "Applies to" demands atomic enforcement: a storage constraint, not read-then-write. */
  readonly atomic: boolean;
}

export type DomainCatalog = ReadonlyMap<string, DomainRuleInfo>;

/** `### BKG-INV-001 — title`. */
const RULE_HEADING = /^([A-Z]{3}-[A-Z]+-\d{3})\s+—\s+(.+)$/m;
const APPLIES_TO = /\*\*Applies to\.\*\*\s*(.+)$/m;
const SECTION = /^### /m;
/** `### FE-STRUCT-02 · review`. */
const CONVENTION_HEADING = /^###\s+([A-Z]{2,4}-[A-Z]{2,8}-\d{2})\s+·/gm;
const TABLE_ROW = '| ';
const TABLE_RULE = /^\|\s*-/;
const INDEX_HEADER = /^Kind of work/i;
const MARKDOWN = '.md';

/** One rule of an invariants.md section, or null when the section is not a rule. */
function readRule(section: string): DomainRuleInfo | null {
  const heading = RULE_HEADING.exec(section);
  if (!heading?.[1] || !heading[2]) return null;
  const applies = APPLIES_TO.exec(section)?.[1] ?? '';
  return {
    id: heading[1],
    title: heading[2].trim(),
    server: /\bserver\b/i.test(applies),
    atomic: /\batomic\b/i.test(applies),
  };
}

/** Rules of a domain package from its invariants.md (`### BKG-INV-001 — title` … `**Applies to.** server (atomic …)`). */
export function readDomainCatalog(factoryRoot: string, domain: string): DomainCatalog {
  const file = join(factoryRoot, 'factory', 'domains', domain, 'invariants.md');
  if (!existsSync(file)) return new Map();
  const rules = readFileSync(file, 'utf8')
    .split(SECTION)
    .slice(1)
    .map(readRule)
    .filter((rule): rule is DomainRuleInfo => rule !== null);
  return new Map(rules.map(rule => [rule.id, rule]));
}

/** Kinds of work a stack profile knows: the first column of its skill index table. */
export function readSkillIndexKinds(factoryRoot: string, stackId: string): string[] {
  const stack = readStackProfile(factoryRoot, stackId);
  const file = join(
    factoryRoot,
    'factory',
    'stacks',
    stackId,
    'skills',
    stack.skillIndex,
    'SKILL.md'
  );
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter(line => line.startsWith(TABLE_ROW) && !TABLE_RULE.test(line))
    .map(line => (line.split('|')[1] ?? '').trim())
    .filter(kind => kind && !INDEX_HEADER.test(kind));
}

/** Convention rule ids of a stack profile (`### FE-STRUCT-02 · review`). */
export function readConventionIds(factoryRoot: string, stackId: string): Set<string> {
  const dir = join(factoryRoot, 'factory', 'stacks', stackId, 'conventions');
  if (!existsSync(dir)) return new Set();
  const texts = readdirSync(dir)
    .filter(name => name.endsWith(MARKDOWN))
    .map(name => readFileSync(join(dir, name), 'utf8'));
  return new Set(
    texts.flatMap(text => [...text.matchAll(CONVENTION_HEADING)].map(match => match[1] ?? ''))
  );
}

/** Ids that appear more than once. */
export const findDuplicates = (ids: readonly string[]): string[] =>
  ids.filter((id, index) => ids.indexOf(id) !== index);
