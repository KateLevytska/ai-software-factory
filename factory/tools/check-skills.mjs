#!/usr/bin/env node
// Validates the Factory's knowledge files: SKILL.md frontmatter, agent
// definitions, convention rule ids and relative links. Exit code 1 on errors.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, basename, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RULE_ID_RE = /\b([A-Z]{2,4})-([A-Z]{2,8})-(\d{2})\b/g;
// A rule is a heading `### FE-SPLIT-02 · auto` (or `· review`).
const RULE_HEADING_RE = /^###\s+([A-Z]{2,4}-[A-Z]{2,8}-\d{2})\s+·\s+(auto|review)\s*$/;
const SECTION_HEADING_RE = /^#\s+([A-Z]{2,4}-[A-Z]{2,8})\s+—/;
// Index row: | [FE-STRUCT](01-structure.md) | Topic | 7 | 4 |
const INDEX_ROW_RE =
  /^\|\s*\[([A-Z]{2,4}-[A-Z]{2,8})\]\(([^)]+)\)\s*\|[^|]*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*$/;
const LINK_RE = /\[[^\]]*\]\(([^)\s]+)\)/g;

// Agent Skills spec: SKILL.md body under 500 lines; reference files over 100 lines need a TOC.
const MAX_SKILL_LINES = 500;
const TOC_THRESHOLD_LINES = 100;
const RESERVED_NAME_WORDS = ['anthropic', 'claude'];

/**
 * Parses the frontmatter subset used by the Factory: `key: value` scalars,
 * `key:` followed by `  - item` lists, and `#` comments.
 */
export function parseFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!match) return null;
  const data = {};
  let listKey = null;
  for (const line of match[1].split(/\r?\n/)) {
    if (/^\s*(#.*)?$/.test(line)) continue;
    const item = /^\s+-\s+(.+?)\s*$/.exec(line);
    if (item && listKey) {
      data[listKey].push(unquote(item[1]));
      continue;
    }
    const kv = /^([A-Za-z][\w-]*):\s*(.*?)\s*$/.exec(line);
    if (!kv) continue;
    const value = kv[2].replace(/\s+#.*$/, '');
    listKey = value === '' ? kv[1] : null;
    data[kv[1]] = value === '' ? [] : unquote(value);
  }
  return { data, body: text.slice(match[0].length) };
}

function unquote(value) {
  return value.replace(/^['"]|['"]$/g, '').trim();
}

/** A block the Factory generates from data (the values of factory-defaults) is data, not instructions. */
const GENERATED_BLOCK =
  /<!-- product-variables:start[^>]*-->[\s\S]*?<!-- product-variables:end -->/g;
const lineCount = text => text.replace(GENERATED_BLOCK, '').split(/\r?\n/).length;
const toPosixPath = p => p.split(sep).join('/');

// Domain rules: `### BKG-INV-001 — title` in factory/domains/<d>/invariants.md
const DOMAIN_RULE_HEADING_RE = /^###\s+([A-Z]{3}-[A-Z]+-\d{3})\s+—/gm;
const DOMAIN_RULE_REF_RE = /\b([A-Z]{3}-(?:INV|LC|AUTH|REV|EVT)-\d{3})\b/g;
// Stack words a domain skill must not depend on (thesis 2.3.3: Domain is stack-independent).
const STACK_WORDS_RE =
  /\b(Angular|PrimeNG|Tailwind|FastAPI|React|Vue|@Component|signal\(|httpResource)\b/;

/** Validates checks/enforcement.json of a stack against its auto rules and checks/run.mjs. */
function checkEnforcement(stackDir, rules, root, errors) {
  const mapFile = join(stackDir, 'checks', 'enforcement.json');
  const auto = [...rules].filter(([, e]) => e === 'auto').map(([id]) => id);
  if (!existsSync(mapFile)) {
    if (auto.length)
      errors.push(
        `${relative(root, stackDir)}: ${auto.length} auto rules but no checks/enforcement.json`
      );
    return;
  }
  const rel = relative(root, mapFile);
  const map = JSON.parse(readFileSync(mapFile, 'utf8')).rules ?? {};
  const runFile = join(stackDir, 'checks', 'run.mjs');
  const implemented = new Set(
    existsSync(runFile)
      ? [...readFileSync(runFile, 'utf8').matchAll(/^\s+'([A-Z]{2,4}-[A-Z]+-\d{2})':\s*ctx/gm)].map(
          m => m[1]
        )
      : []
  );
  for (const id of auto)
    if (!map[id]?.length) errors.push(`${rel}: auto rule ${id} has no enforcer`);
  for (const [id, enforcers] of Object.entries(map)) {
    if (!rules.has(id)) errors.push(`${rel}: unknown rule ${id}`);
    else if (rules.get(id) !== 'auto')
      errors.push(`${rel}: ${id} is a review rule; mark it auto or remove it`);
    if (enforcers.some(e => e.by === 'checks') && !implemented.has(id))
      errors.push(`${rel}: ${id} is mapped to checks but checks/run.mjs has no such check`);
  }
  for (const id of implemented)
    if (!map[id]?.some(e => e.by === 'checks'))
      errors.push(`${relative(root, runFile)}: check ${id} is missing from enforcement.json`);
  checkCountInReadme(join(stackDir, 'checks', 'README.md'), implemented.size, root, errors);
}

/** The checks README names how many checks run.mjs has; run-8 found 11 named for 23 (a stale count reads as a gap). */
function checkCountInReadme(readmeFile, count, root, errors) {
  if (!existsSync(readmeFile)) return;
  const named = /\((\d+) checks\)/.exec(readFileSync(readmeFile, 'utf8'));
  if (named && Number(named[1]) !== count)
    errors.push(`${relative(root, readmeFile)}: names ${named[1]} checks, run.mjs has ${count}`);
}

/** Extracts the section id and the rules (id → enforcement) of one section file. */
export function parseConventions(text) {
  const rules = new Map();
  const duplicates = [];
  let section = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const s = SECTION_HEADING_RE.exec(line);
    if (s && !section) section = s[1];
    const m = RULE_HEADING_RE.exec(line);
    if (!m) continue;
    if (rules.has(m[1])) duplicates.push(m[1]);
    rules.set(m[1], m[2]);
  }
  return { section, rules, duplicates };
}

/** Validates a stack's conventions/ folder; returns its rules (id → enforcement). */
function checkConventionsDir(dir, root, errors) {
  const rules = new Map();
  const sections = new Map(); // section id → { file, total, auto }
  for (const file of walk(dir, f => f.endsWith('.md') && basename(f) !== 'README.md')) {
    const rel = relative(root, file);
    const text = readFileSync(file, 'utf8');
    const parsed = parseConventions(text);
    if (!parsed.section) errors.push(`${rel}: first heading must be "# <SECTION-ID> — <title>"`);
    if (parsed.rules.size === 0)
      errors.push(`${rel}: no rules found (expected "### <ID> · auto|review")`);
    parsed.duplicates.forEach(id => errors.push(`${rel}: duplicate rule id ${id}`));
    for (const [id, enforcement] of parsed.rules) {
      if (parsed.section && !id.startsWith(`${parsed.section}-`))
        errors.push(`${rel}: rule ${id} does not belong to section ${parsed.section}`);
      if (rules.has(id)) errors.push(`${rel}: rule id ${id} already defined in another file`);
      rules.set(id, enforcement);
    }
    if (parsed.section) {
      const auto = [...parsed.rules.values()].filter(e => e === 'auto').length;
      sections.set(parsed.section, { file: basename(file), total: parsed.rules.size, auto });
    }
    checkLinks(file, text, errors, root);
  }

  const index = join(dir, 'README.md');
  if (!existsSync(index)) {
    errors.push(`${relative(root, dir)}: missing README.md index`);
    return rules;
  }
  const indexText = readFileSync(index, 'utf8');
  const listed = new Set();
  for (const line of indexText.split(/\r?\n/)) {
    const m = INDEX_ROW_RE.exec(line.trim());
    if (!m) continue;
    const [, id, file, total, auto] = m;
    listed.add(id);
    const actual = sections.get(id);
    if (!actual) errors.push(`${relative(root, index)}: lists unknown section ${id}`);
    else if (actual.file !== file || actual.total !== Number(total) || actual.auto !== Number(auto))
      errors.push(
        `${relative(root, index)}: ${id} row says ${file} ${total}/${auto}, actual ${actual.file} ${actual.total}/${actual.auto}`
      );
  }
  for (const id of sections.keys())
    if (!listed.has(id)) errors.push(`${relative(root, index)}: section ${id} is not listed`);
  checkLinks(index, indexText, errors, root);
  return rules;
}

function walk(dir, predicate, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, predicate, out);
    else if (predicate(full)) out.push(full);
  }
  return out;
}

function ruleIdsIn(text) {
  return [...text.matchAll(RULE_ID_RE)].map(m => m[0]);
}

/** `FE-DATA-01 … FE-DATA-05`: a range of one section's rules, as skills write it. */
const RULE_RANGE_RE = /\b([A-Z]{2,4}-[A-Z]{2,8}-)(\d{2})\s*(?:…|\.\.\.|–)\s*\1(\d{2})\b/g;

/** Every rule id a text names, ranges included. */
function listCitedRules(text) {
  const ranges = [...text.matchAll(RULE_RANGE_RE)].flatMap(([, prefix, first, last]) =>
    Array.from(
      { length: Number(last) - Number(first) + 1 },
      (_, offset) => `${prefix}${String(Number(first) + offset).padStart(2, '0')}`
    )
  );
  return new Set([...ruleIdsIn(text), ...ranges]);
}

const SKILL_REF_RE = /`((?:fe|be|qa|tpl)-[a-z0-9-]+)`/g;
const REQUIRES_RE = /^requires:\n((?:[ \t]+-[ \t]+\S+\n?)+)/m;

/** The skills an index reaches: the ones it names and, transitively, what they `require`. */
function listReachedSkills(skillsDir, indexText) {
  const reached = [...indexText.matchAll(SKILL_REF_RE)].map(match => match[1]);
  for (let index = 0; index < reached.length; index++) {
    const file = join(skillsDir, reached[index], 'SKILL.md');
    const required = existsSync(file) ? REQUIRES_RE.exec(readFileSync(file, 'utf8'))?.[1] : '';
    for (const [, name] of (required ?? '').matchAll(/-[ \t]+(\S+)/g))
      if (!reached.includes(name)) reached.push(name);
  }
  return reached.filter(name => existsSync(join(skillsDir, name, 'SKILL.md')));
}

/**
 * The reviewer and the executor judge by the same rules (run-4, case 46): every `· review` rule
 * of a stack is cited by a skill its skill index reaches. Otherwise only the reviewer checks it
 * and the executor never reads it. Stacks without `stack.yaml → skillIndex` are skipped.
 */
function checkReviewAlignment(stackDir, rules, root, errors) {
  const stackFile = join(stackDir, 'stack.yaml');
  const indexName = existsSync(stackFile)
    ? /^skillIndex:\s*(\S+)/m.exec(readFileSync(stackFile, 'utf8'))?.[1]
    : null;
  const skillsDir = join(stackDir, 'skills');
  const indexFile = indexName ? join(skillsDir, indexName, 'SKILL.md') : null;
  if (!indexFile || !existsSync(indexFile)) return;
  const cited = new Set(
    listReachedSkills(skillsDir, readFileSync(indexFile, 'utf8')).flatMap(name => [
      ...listCitedRules(readFileSync(join(skillsDir, name, 'SKILL.md'), 'utf8')),
    ])
  );
  for (const [id, enforcement] of rules)
    if (enforcement === 'review' && !cited.has(id))
      errors.push(
        `${relative(root, stackDir)}: review rule ${id} is in no skill that ${indexName} reaches: the reviewer checks it, the executor never reads it`
      );
}

function checkLinks(file, text, errors, root) {
  for (const [, target] of text.matchAll(LINK_RE)) {
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const path = resolve(dirname(file), target.split('#')[0]);
    if (!existsSync(path)) errors.push(`${relative(root, file)}: broken link → ${target}`);
  }
}

/** Stack that owns a file, if the file lives under factory/stacks/<stack>/. */
function owningStack(file, root) {
  const parts = relative(join(root, 'factory', 'stacks'), file).split(sep);
  return parts[0] && parts[0] !== '..' ? parts[0] : null;
}

/** Runs all checks; returns { errors, warnings, stats }. */
// --- The frame every SKILL.md shares (run-3, case 64: Claude's skill authoring practices) -------

/** The first line of the body names what governs the skill: its rules, or the gates that check it. */
const FRAME_LINE_RE = /^(Rules\b|Domain rules:|Checked by:)/;
/** One name for each recurring kind of section; the synonyms it replaces. */
const SECTION_SYNONYMS = new Map([
  ['Never', "Don't"],
  ['Rules in short', 'Checklist'],
  ['Done when', 'Checklist'],
  ['Minimum tests', 'Tests'],
]);
/** History belongs in the conventions' "Fixed" notes; a skill says what to do now. */
const HISTORY_RE = /\((?:[^()]*;\s*)?run-\d+[^)]*\)|\bcases? \d+\)/;
/** A sentence this long copied from a convention: the skill cites the rule id instead. */
const MIN_COPIED_WORDS = 10;

const normalizeSentence = sentence => sentence.replace(/\W+/g, ' ').trim().toLowerCase();
function listSentences(text) {
  return text
    .replace(/```[\s\S]*?```/g, '')
    .split(/(?<=[.!?])\s+|\n/)
    .map(normalizeSentence)
    .filter(sentence => sentence.split(' ').length >= MIN_COPIED_WORDS);
}

/** Title, frame line, section names, no history, no copied convention text. */
function checkSkillFrame(rel, body, conventionSentences, errors) {
  const lines = body.split(/\r?\n/).filter(line => line.trim() !== '');
  if (!/^# \S/.test(lines[0] ?? '')) errors.push(`${rel}: the body starts with "# <title>"`);
  if (!FRAME_LINE_RE.test(lines[1] ?? ''))
    errors.push(
      `${rel}: the line after the title names the rules ("Rules: …", "Domain rules: …") or the gates ("Checked by: …")`
    );
  for (const [, heading] of body.matchAll(/^## (.+)$/gm))
    if (SECTION_SYNONYMS.has(heading.trim()))
      errors.push(
        `${rel}: "## ${heading.trim()}" → "## ${SECTION_SYNONYMS.get(heading.trim())}" (one name per kind of section)`
      );
  if (HISTORY_RE.test(body))
    errors.push(`${rel}: run/case notes are history; keep them in the conventions' "Fixed" notes`);
  const copied = listSentences(body).find(sentence => conventionSentences.has(sentence));
  if (copied)
    errors.push(
      `${rel}: copies a convention ("${copied.slice(0, 60)}…"); cite the rule id instead`
    );
}

export function checkFactory(root) {
  const errors = [];
  const warnings = [];
  const factory = join(root, 'factory');

  // Conventions per stack
  const conventions = new Map();
  const stacksDir = join(factory, 'stacks');
  for (const stack of existsSync(stacksDir) ? readdirSync(stacksDir) : []) {
    const dir = join(stacksDir, stack, 'conventions');
    if (!existsSync(dir)) continue;
    conventions.set(stack, checkConventionsDir(dir, root, errors));
  }
  const allRules = new Set([...conventions.values()].flatMap(r => [...r.keys()]));

  // Every "auto" rule needs an enforcer, and every enforcer must exist.
  for (const [stack, rules] of conventions)
    checkEnforcement(join(stacksDir, stack), rules, root, errors);
  for (const [stack, rules] of conventions)
    checkReviewAlignment(join(stacksDir, stack), rules, root, errors);

  // Domain packages: rule ids from invariants.md
  const domainRules = new Map(); // id → domain
  const domainsDir = join(factory, 'domains');
  for (const domain of existsSync(domainsDir) ? readdirSync(domainsDir) : []) {
    const file = join(domainsDir, domain, 'invariants.md');
    if (!existsSync(file)) continue;
    for (const [, id] of readFileSync(file, 'utf8').matchAll(DOMAIN_RULE_HEADING_RE)) {
      if (domainRules.has(id)) errors.push(`${relative(root, file)}: duplicate domain rule ${id}`);
      domainRules.set(id, domain);
    }
  }

  // Skills
  const conventionSentences = new Set(
    walk(factory, f => f.includes(`${sep}conventions${sep}`) && f.endsWith('.md')).flatMap(f =>
      listSentences(readFileSync(f, 'utf8'))
    )
  );
  const skillFiles = walk(factory, f => basename(f) === 'SKILL.md');
  const skillNames = new Map();
  for (const file of skillFiles) {
    const rel = relative(root, file);
    const text = readFileSync(file, 'utf8');
    const fm = parseFrontmatter(text);
    if (!fm) {
      errors.push(`${rel}: missing frontmatter`);
      continue;
    }
    const { name, description } = fm.data;
    const folder = basename(dirname(file));
    if (!name) errors.push(`${rel}: frontmatter.name is required`);
    else {
      if (!NAME_RE.test(name) || name.length > 64)
        errors.push(`${rel}: name "${name}" must be kebab-case, ≤ 64 chars`);
      if (RESERVED_NAME_WORDS.some(word => name.includes(word)))
        errors.push(`${rel}: name "${name}" must not contain a reserved word`);
      if (name !== folder) errors.push(`${rel}: name "${name}" must equal folder "${folder}"`);
      // An agent sees the core and domain skills plus the skills of its own stack only (Context
      // Builder: role's stack first), so alternative stacks of one layer may reuse names
      // (fastify-postgres and fastapi-postgres both have be-api-endpoints); a name must be unique
      // among the skills one agent can see.
      const scope = /^factory\/stacks\/([^/]+)\//.exec(rel.split(sep).join('/'))?.[1] ?? '';
      const clash = (skillNames.get(name) ?? []).find(
        other => !scope || !other.scope || other.scope === scope
      );
      if (clash) errors.push(`${rel}: duplicate skill name "${name}" (also ${clash.rel})`);
      skillNames.set(name, [...(skillNames.get(name) ?? []), { scope, rel }]);
    }
    if (!description) errors.push(`${rel}: frontmatter.description is required`);
    else {
      if (description.length > 1024) errors.push(`${rel}: description exceeds 1024 chars`);
      if (/<[^>]+>/.test(description)) errors.push(`${rel}: description must not contain XML tags`);
      if (!/\bUse (?:when|whenever|while|for|in|before|after|at)\b/.test(description))
        errors.push(
          `${rel}: description says what the skill does, then when to use it ("Use when …")`
        );
      if (/^(i|you)\b|\b(i can|you can|your)\b/i.test(description))
        errors.push(`${rel}: description is written in the third person`);
    }
    if (fm.body.trim().length === 0) errors.push(`${rel}: empty body`);
    else checkSkillFrame(rel, fm.body, conventionSentences, errors);
    const stackWord = toPosixPath(rel).startsWith('factory/domains/') && STACK_WORDS_RE.exec(text);
    if (stackWord)
      errors.push(
        `${rel}: domain skill mentions "${stackWord[1]}"; keep domain knowledge stack-independent`
      );
    // The Context Builder selects a domain skill by what it declares (run-3, case 67): the rules it
    // explains and the layers (frontend, backend, qa) that need it.
    if (toPosixPath(rel).startsWith('factory/domains/'))
      for (const key of ['rules', 'layers'])
        if (
          !new RegExp(`^metadata:\\n(?:[ \\t]+[\\w-]+:.*\\n)*?[ \\t]+${key}:\\s*\\S`, 'm').test(
            text
          )
        )
          errors.push(
            `${rel}: domain skill needs metadata.${key} (the Context Builder selects it by them)`
          );
    if (lineCount(text) > MAX_SKILL_LINES)
      errors.push(`${rel}: SKILL.md exceeds ${MAX_SKILL_LINES} lines; move detail to references/`);

    // Rule ids must exist in the owning stack's conventions (or any stack for core/domain skills).
    const stack = owningStack(file, root);
    const known = stack ? (conventions.get(stack) ?? new Map()) : allRules;
    const skillDir = dirname(file);
    const references = walk(join(skillDir, 'references'), f => f.endsWith('.md'));
    for (const doc of [file, ...references]) {
      const docText = readFileSync(doc, 'utf8');
      for (const id of ruleIdsIn(docText))
        if (!known.has(id) && /^(FE|BE|QA)-/.test(id))
          errors.push(`${relative(root, doc)}: unknown rule id ${id}`);
      for (const [, id] of docText.matchAll(DOMAIN_RULE_REF_RE))
        if (!domainRules.has(id)) errors.push(`${relative(root, doc)}: unknown domain rule ${id}`);
      checkLinks(doc, docText, errors, root);
    }
    for (const ref of references) {
      const refText = readFileSync(ref, 'utf8');
      if (lineCount(refText) > TOC_THRESHOLD_LINES && !/^##\s+Contents\b/m.test(refText))
        warnings.push(
          `${relative(root, ref)}: over ${TOC_THRESHOLD_LINES} lines, add a "## Contents" section`
        );
    }
  }

  // Agents
  const agentFiles = walk(join(factory, 'core', 'agents'), f => basename(f) === 'agent.md');
  for (const file of agentFiles) {
    const rel = relative(root, file);
    const dir = dirname(file);
    const fm = parseFrontmatter(readFileSync(file, 'utf8'));
    if (!fm) {
      errors.push(`${rel}: missing frontmatter`);
      continue;
    }
    for (const key of ['name', 'description', 'tools', 'version'])
      if (!fm.data[key]) errors.push(`${rel}: frontmatter.${key} is required`);
    if (fm.data.name !== basename(dir))
      errors.push(`${rel}: name must equal folder "${basename(dir)}"`);
    if (typeof fm.data.tools === 'string' && /\bSkill\b/.test(fm.data.tools))
      errors.push(
        `${rel}: preload skills with the "skills" field instead of listing the Skill tool`
      );
    const preloaded = Array.isArray(fm.data.skills) ? fm.data.skills : [];
    if (fm.data.skills !== undefined && !Array.isArray(fm.data.skills))
      errors.push(`${rel}: "skills" must be a YAML list`);
    for (const companion of ['io-contract.json', 'validation.yaml']) {
      const path = join(dir, companion);
      if (!existsSync(path)) errors.push(`${rel}: missing ${companion}`);
      else if (companion.endsWith('.json')) {
        try {
          const schema = JSON.parse(readFileSync(path, 'utf8'));
          if (!schema.input || !schema.output)
            errors.push(`${relative(root, path)}: needs input and output`);
        } catch (e) {
          errors.push(`${relative(root, path)}: invalid JSON (${e.message})`);
        }
      }
    }
    // Skills an agent names in backticks should exist; missing ones are planned (warning).
    const refs = new Set([
      ...preloaded,
      ...[
        ...fm.body.matchAll(/`((?:fe|be|tpl|booking)-[a-z0-9-]+|result-format|ac-traceability)`/g),
      ].map(m => m[1]),
    ]);
    for (const ref of refs) {
      if (ref.endsWith('-')) continue;
      if (!skillNames.has(ref))
        warnings.push(`${rel}: references skill "${ref}" that does not exist yet`);
    }
  }

  return {
    errors,
    warnings,
    stats: { skills: skillFiles.length, agents: agentFiles.length, rules: allRules.size },
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const { errors, warnings, stats } = checkFactory(root);
  warnings.forEach(w => process.stdout.write(`warn  ${w}\n`));
  errors.forEach(e => process.stdout.write(`error ${e}\n`));
  process.stdout.write(
    `\n${stats.agents} agent(s), ${stats.skills} skill(s), ${stats.rules} convention rule(s): ` +
      `${errors.length} error(s), ${warnings.length} warning(s)\n`
  );
  process.exit(errors.length ? 1 : 0);
}
