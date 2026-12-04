// The product's documentation as the console shows it (24.11, like Jira's links): its use cases from
// the approved specification; the rules it follows — the domain's invariants, the Factory's
// defaults and the conventions of its stacks — and its architecture's decisions. Each use case
// and rule links the tasks that name it or whose review or QA cites it.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  DocLinkVia,
  RuleFamily,
  type DocDecision,
  type DocRule,
  type DocTaskLink,
  type DocUseCase,
  type ProductDocs,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import type { Specification } from '../runtime/provider.ts';

/** `### BKG-INV-001 — title`, `### DEF-ACC-01 · title`, `### FE-TW-03 · auto`. */
const RULE_HEADING = /^### ([A-Z]{2,4}-[A-Z]{2,8}-\d{2,3})\s*[—·]\s*(.+)$/;
const RULE_ID = /\b[A-Z]{2,4}-[A-Z]{2,8}-\d{2,3}\b/g;
const SECTION_END = /^#{1,3} /;
const MARKDOWN = '.md';
const ARCHITECTURE = 'docs/architecture/architecture.md';
const DECISIONS_HEADING = /^## Cross-cutting decisions/;
const TABLE_ROW = /^\| (.+?) \| (.+) \|$/;
const TABLE_HEADER = /^(Topic|-+)$/;

/** Where the rules live, relative to the Factory's root. */
export interface DocSources {
  readonly factoryRoot: string;
  readonly domain: string;
  /** Stack profiles of the project (their conventions). */
  readonly stacks: readonly string[];
  /** The product repository's main working tree (its architecture), when there is one. */
  readonly repoRoot: string | null;
}

/** What links a rule or a use case to tasks: what they name, and what their findings cite. */
export interface DocLinks {
  readonly tasks: readonly Task[];
  /** Rule ids the reviews and QA of each task cite. */
  readonly citedBy: ReadonlyMap<string, ReadonlySet<string>>;
}

interface RawRule {
  readonly id: string;
  readonly title: string;
  readonly text: string;
}

/** The `###` sections of a markdown file that are rules: id, title and the text under them. */
export function readRuleSections(text: string): RawRule[] {
  const rules: { id: string; title: string; lines: string[] }[] = [];
  let current: { id: string; title: string; lines: string[] } | null = null;
  for (const line of text.split('\n')) {
    const heading = RULE_HEADING.exec(line);
    if (heading) {
      current = { id: heading[1] ?? '', title: (heading[2] ?? '').trim(), lines: [] };
      rules.push(current);
    } else if (SECTION_END.test(line)) current = null;
    else current?.lines.push(line);
  }
  return rules.map(rule => ({
    id: rule.id,
    title: rule.title,
    text: rule.lines.join('\n').trim(),
  }));
}

const readFile = (path: string): string => (existsSync(path) ? readFileSync(path, 'utf8') : '');

function readFamily(sources: DocSources, family: RuleFamily, files: readonly string[]) {
  return files.flatMap(file =>
    readRuleSections(readFile(file)).map(rule => ({
      ...rule,
      family,
      source: relative(sources.factoryRoot, file),
    }))
  );
}

const listMarkdown = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter(name => name.endsWith(MARKDOWN))
        .sort()
        .map(name => join(dir, name))
    : [];

/** Every rule the product follows, from its sources, without the task links yet. */
function readRules(sources: DocSources) {
  const factory = join(sources.factoryRoot, 'factory');
  return [
    ...readFamily(sources, RuleFamily.Domain, [
      join(factory, 'domains', sources.domain, 'invariants.md'),
    ]),
    ...readFamily(sources, RuleFamily.Defaults, [
      join(factory, 'core', 'skills', 'factory-defaults', 'SKILL.md'),
    ]),
    ...readFamily(
      sources,
      RuleFamily.Convention,
      [...new Set(sources.stacks)].flatMap(stack =>
        listMarkdown(join(factory, 'stacks', stack, 'conventions'))
      )
    ),
  ];
}

/** The cross-cutting decisions of the product's architecture: its table's rows. */
export function readDecisions(architecture: string): DocDecision[] {
  const lines = architecture.split('\n');
  const start = lines.findIndex(line => DECISIONS_HEADING.test(line));
  if (start < 0) return [];
  const end = lines.findIndex((line, index) => index > start && SECTION_END.test(line));
  return lines
    .slice(start + 1, end < 0 ? undefined : end)
    .map(line => TABLE_ROW.exec(line.trim()))
    .filter((row): row is RegExpExecArray => row !== null && !TABLE_HEADER.test(row[1] ?? ''))
    .map(row => ({
      topic: (row[1] ?? '').trim(),
      decision: (row[2] ?? '').trim(),
      rules: [...new Set((row[0] ?? '').match(RULE_ID) ?? [])],
    }));
}

const linkTask = (task: Task, via: DocLinkVia): DocTaskLink => ({
  id: task.id,
  title: task.title,
  state: task.state,
  via,
});

/** The tasks that name a rule, then those whose findings cite it. */
function linkRule(id: string, links: DocLinks): DocTaskLink[] {
  const naming = links.tasks.filter(task => task.domainRules.includes(id));
  const named = new Set(naming.map(task => task.id));
  const citing = links.tasks.filter(
    task => !named.has(task.id) && links.citedBy.get(task.id)?.has(id)
  );
  return [
    ...naming.map(task => linkTask(task, DocLinkVia.Task)),
    ...citing.map(task => linkTask(task, DocLinkVia.Finding)),
  ];
}

/** The documentation of the product with every use case and rule linked to its tasks. */
export function buildProductDocs(
  sources: DocSources,
  specification: Specification | undefined,
  links: DocLinks
): ProductDocs {
  const useCases: DocUseCase[] = (specification?.useCases ?? []).map(useCase => ({
    ...useCase,
    tasks: links.tasks
      .filter(task => task.covers?.includes(useCase.id))
      .map(task => linkTask(task, DocLinkVia.Task)),
  }));
  const rules: DocRule[] = readRules(sources).map(rule => ({
    ...rule,
    tasks: linkRule(rule.id, links),
  }));
  const architecture = sources.repoRoot ? readFile(join(sources.repoRoot, ARCHITECTURE)) : '';
  return { useCases, rules, decisions: readDecisions(architecture) };
}
