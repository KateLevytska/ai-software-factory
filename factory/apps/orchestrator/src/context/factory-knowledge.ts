// The Factory's knowledge files the Context Builder reads: agent definitions (agent.md), skill
// frontmatter, stack skill indexes and the domain skills with the rules they cover.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentRole } from '../../../../packages/contracts/src/index.ts';
import type { StackProfile } from '../quality/gate-config.ts';
import { parseYaml, type YamlValue } from '../quality/yaml-lite.ts';
import { readText, removeDuplicates } from './context-source.ts';

const FRONTMATTER = /^---\n([\s\S]*?)\n---/;
const SKILL_FILE = 'SKILL.md';
const AGENT_FILE = 'agent.md';
const TABLE_ROW = /^\|/;
const TABLE_RULE = /^\|\s*-/;
/** Skill names in a skill index: `fe-…`, `be-…`, `qa-…`, `tpl-…`. */
const SKILL_NAME = /`((?:fe|be|qa|tpl)-[a-z0-9-]+)`/g;
const LIST_SEPARATOR = /\s*,\s*/;
/** A kind of work with the kind of code it works on: `Bug fix (Write endpoint)`. */
const KIND_WITH_SUBJECT = /^(.+?)\s*\((.+)\)$/;

type YamlMap = Record<string, YamlValue>;
const asMap = (value: YamlValue | undefined): YamlMap =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const asList = (value: YamlValue | undefined): string[] => {
  if (Array.isArray(value)) return value.map(String);
  return typeof value === 'string' && value ? value.split(LIST_SEPARATOR) : [];
};

/** The frontmatter of a markdown file as YAML. */
export function readFrontmatter(path: string): YamlMap {
  const block = FRONTMATTER.exec(readText(path))?.[1];
  return block ? asMap(parseYaml(block)) : {};
}

/** The first column of a markdown table, without the header row and its rule. */
function readFirstColumn(section: string, header: RegExp): string[] {
  return section
    .split('\n')
    .filter(line => TABLE_ROW.test(line) && !TABLE_RULE.test(line))
    .map(line => (line.split('|')[1] ?? '').replace(/`/g, '').trim())
    .filter(cell => cell && !header.test(cell));
}

/** A `## heading` section of a markdown text. */
const readSection = (text: string, heading: string): string =>
  new RegExp(`## ${heading}\\s+([\\s\\S]*?)(\\n## |$)`).exec(text)?.[1] ?? '';

const listSkillNames = (text: string): string[] =>
  [...text.matchAll(SKILL_NAME)].map(match => match[1] ?? '');

/** A row's name without the note in brackets: `HTTP plumbing (auth, refresh, errors)` → `HTTP plumbing`. */
const ROW_NOTE = /\s*\([^)]*\)$/;

/** Whether a kind names this row: in full, or by its name without the note (run-4, case 2). */
const isSameKind = (row: string, kind: string): boolean =>
  [row, row.replace(ROW_NOTE, '')].some(name => name.toLowerCase() === kind.trim().toLowerCase());

/** Whether a kind (one part of it) is a row of the index. */
export const isKindRow = (rows: readonly string[], kind: string): boolean =>
  rows.some(row => isSameKind(row, kind));

/**
 * `Bug fix (Write endpoint)` → `Bug fix`, `Write endpoint`. A row of the index is itself, brackets
 * and all — `HTTP plumbing (auth, refresh, errors)` is one kind (run-4, case 2) — and so is a kind
 * whose parts are not both rows.
 */
export function splitKind(kind: string, rows: readonly string[]): string[] {
  const trimmed = kind.trim();
  if (isKindRow(rows, trimmed)) return [trimmed];
  const match = KIND_WITH_SUBJECT.exec(trimmed);
  const parts = match ? [match[1] ?? '', match[2] ?? ''] : [];
  const bothRows = parts.length > 0 && parts.every(part => isKindRow(rows, part));
  return bothRows ? parts : [trimmed];
}

/** Every kind of work a task spans: its main kind first, then the additional ones. */
export const listTaskKinds = (task: {
  readonly kind: string;
  readonly additionalKinds?: readonly string[];
}): string[] => removeDuplicates([task.kind, ...(task.additionalKinds ?? [])]);

/** The row of the skill index that brings the skills of a page pattern (Task.ui.pattern). */
const PATTERN_ROW_PREFIX = 'Page pattern';

/** Kinds of work a task's UI brief adds: its page pattern's row, when it names one. */
export const listPatternKinds = (task: {
  readonly ui?: { readonly pattern?: string };
}): string[] => (task.ui?.pattern ? [`${PATTERN_ROW_PREFIX} ${task.ui.pattern}`] : []);

/** The kinds of a task in one line: `Form + Writing data (create / update / delete)`. */
export const describeTaskKinds = (task: {
  readonly kind: string;
  readonly additionalKinds?: readonly string[];
}): string => listTaskKinds(task).join(' + ');

/** A domain skill and what it covers: the rules it explains, for the layers that need it. */
interface DomainSkill {
  readonly name: string;
  readonly rules: readonly string[];
  readonly layers: readonly string[];
}

export class FactoryKnowledge {
  private readonly factoryRoot: string;

  constructor(factoryRoot: string) {
    this.factoryRoot = factoryRoot;
  }

  resolvePath(...parts: string[]): string {
    return join(this.factoryRoot, 'factory', ...parts);
  }

  findAgentFile(role: AgentRole): string {
    return this.resolvePath('core', 'agents', role, AGENT_FILE);
  }

  /** A list of the role's agent.md frontmatter (`skills:`, `artifacts:`, `domain:`, `project:` …). */
  readAgentList(role: AgentRole, key: string): string[] {
    return asList(readFrontmatter(this.findAgentFile(role))[key]);
  }

  findSkillFile(stack: StackProfile, skill: string): string {
    return this.resolvePath('stacks', stack.id, 'skills', skill, SKILL_FILE);
  }

  /**
   * "Always in context" + the table rows of the task's kinds (the stack's skill index): the union
   * when a task spans several rows (case 45). A kind may name the kind of code it works on in
   * brackets — `Bug fix (Write endpoint)` — and then brings that row's skills too (run-3, case 77).
   */
  listStackSkills(stack: StackProfile, kinds: readonly string[]): string[] {
    const index = readText(this.findSkillFile(stack, stack.skillIndex));
    const always = /## Always in context\s+([^\n]+)/.exec(index)?.[1] ?? '';
    const lines = index.split('\n');
    const rows = kinds
      .flatMap(kind => splitKind(kind, this.listStackKinds(stack)))
      .map(
        part => lines.find(line => line.toLowerCase().startsWith(`| ${part.toLowerCase()}`)) ?? ''
      );
    return removeDuplicates([...listSkillNames(always), ...rows.flatMap(listSkillNames)]);
  }

  /**
   * Skills a selected skill needs (SKILL.md frontmatter `requires:` list), transitively:
   * a template that builds on another template's files brings that template along.
   */
  addRequiredSkills(names: readonly string[], stack: StackProfile): string[] {
    const all = [...names];
    for (let index = 0; index < all.length; index++) {
      const required = asList(
        readFrontmatter(this.findSkillFile(stack, all[index] ?? ''))['requires']
      );
      all.push(...required.filter(name => !all.includes(name)));
    }
    return all;
  }

  /** Kinds of work of a stack: the rows of "## By kind of work" in its skill index. */
  listStackKinds(stack: StackProfile): string[] {
    const index = readText(this.findSkillFile(stack, stack.skillIndex));
    return readFirstColumn(readSection(index, 'By kind of work'), /^kind of work/i);
  }

  /** Kinds of work of a role without a stack: the rows of "## Kinds of task" in its agent.md. */
  listAgentKinds(role: AgentRole): string[] {
    const file = this.findAgentFile(role);
    return existsSync(file)
      ? readFirstColumn(readSection(readText(file), 'Kinds of task'), /^kind$/i)
      : [];
  }

  /**
   * The domain skills a layer needs for the rules a task touches: each skill names the rules it
   * explains and the layers it serves (SKILL.md → metadata.rules, metadata.layers) — the client
   * explains a rule, the server guarantees it, QA proves it from outside.
   */
  findDomainSkills(domain: string, layer: string, rules: readonly string[]): string[] {
    const skills = this.listDomainSkills(domain).filter(skill => skill.layers.includes(layer));
    return removeDuplicates(
      rules.flatMap(rule =>
        skills.filter(skill => skill.rules.includes(rule)).map(skill => skill.name)
      )
    );
  }

  private listDomainSkills(domain: string): DomainSkill[] {
    const dir = this.resolvePath('domains', domain, 'skills');
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .sort()
      .map(name => ({
        name,
        metadata: asMap(readFrontmatter(join(dir, name, SKILL_FILE))['metadata']),
      }))
      .map(({ name, metadata }) => ({
        name,
        rules: asList(metadata['rules']),
        layers: asList(metadata['layers']),
      }));
  }
}
