// Copied code and repeated definitions within one layer (FE-CQ-16/17, BE-CQ-15/16, QA-CQ-10/11).
// Duplication was the most frequent major review finding of run-4 (BE-CQ-05, FE-CQ-05, QA-CQ-03),
// and most of it was verbatim: a helper copied from another feature, the same markup in two
// templates, one enum under two names. The reviewer found it a round late; these checks find it
// in the executor's own run. Text-based and dependency-free, like the other checks.
import { createHash } from 'node:crypto';
import { lineOf, withoutComments } from './code-quality.mjs';

/** Kinds of source the copy check reads; each has its own tokens and thresholds. */
export const SourceKind = Object.freeze({
  Script: 'script',
  Template: 'template',
});

/**
 * Smallest copy worth a finding: enough tokens to be a block rather than a call, enough lines to
 * be code a person would extract, enough names to be more than brackets. A stack may raise them
 * (QA specs repeat their arrange steps on purpose).
 */
export const COPY_THRESHOLDS = Object.freeze({
  [SourceKind.Script]: { minTokens: 40, minLines: 4, minNames: 10 },
  [SourceKind.Template]: { minTokens: 35, minLines: 3, minNames: 8 },
});

const SCRIPT_TOKEN =
  /`(?:\\[\s\S]|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|[A-Za-z_$][\w$]*|\d[\w.]*|=>|\.\.\.|[^\s\w]/g;
const TEMPLATE_TOKEN = /<\/?[\w-]+|"[^"]*"|'[^']*'|[\w$.-]+|[^\s\w]/g;
const NAME_TOKEN = /^[A-Za-z_$][\w$-]*$/;
/** `import … from '…'` and `export … from '…'`: wiring that is alike in every file, never a copy. */
const MODULE_LINE =
  /^[ \t]*(?:import|export)\b[^;]*?\bfrom\s*['"][^'"]+['"];?|^[ \t]*import\s*['"][^'"]+['"];?/gm;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const KEY_SEPARATOR = '\u0000';
const TOKEN_SEPARATOR = '\u0001';

const replaceWithSpaces = text => text.replace(/[^\n]/g, ' ');

/** The tokens of a source with the line each starts on. */
export function tokenize(text, kind) {
  const isTemplate = kind === SourceKind.Template;
  const clean = isTemplate
    ? text.replace(HTML_COMMENT, replaceWithSpaces)
    : withoutComments(text).replace(MODULE_LINE, replaceWithSpaces);
  const pattern = isTemplate ? TEMPLATE_TOKEN : SCRIPT_TOKEN;
  return [...clean.matchAll(pattern)].map(match => ({
    text: match[0],
    line: lineOf(clean, match.index),
  }));
}

const hashWindow = (tokens, start, size) =>
  createHash('sha1')
    .update(
      tokens
        .slice(start, start + size)
        .map(token => token.text)
        .join(TOKEN_SEPARATOR)
    )
    .digest('base64');

/** Where each window of `size` tokens occurs: hash → [{ file, start }]. */
function mapWindows(sources, size) {
  const windows = new Map();
  for (const source of sources)
    for (let start = 0; start + size <= source.tokens.length; start++) {
      const key = hashWindow(source.tokens, start, size);
      windows.set(key, [...(windows.get(key) ?? []), { file: source.file, start }]);
    }
  return windows;
}

const isOverlap = (first, other, size) =>
  other.file === first.file && other.start - first.start < size;

/** Window starts of every repeated window, keyed by the two files and the offset between them. */
function matchWindows(windows, size) {
  const runs = new Map();
  for (const [first, ...others] of windows.values())
    for (const other of others.filter(place => !isOverlap(first, place, size))) {
      const key = [first.file, other.file, other.start - first.start].join(KEY_SEPARATOR);
      runs.set(key, [...(runs.get(key) ?? []), first.start]);
    }
  return runs;
}

/** Consecutive window starts become one copied region: [first start, last start + size). */
function mergeStarts(starts, size) {
  const regions = [];
  for (const start of [...starts].sort((left, right) => left - right)) {
    const last = regions.at(-1);
    if (last && start <= last.end - size + 1) last.end = start + size;
    else regions.push({ start, end: start + size });
  }
  return regions;
}

const countNames = (tokens, region) =>
  tokens.slice(region.start, region.end).filter(token => NAME_TOKEN.test(token.text)).length;

/** The lines a region of tokens spans in its file. */
const measureLines = (tokens, region) => ({
  from: tokens[region.start].line,
  to: tokens[region.end - 1].line,
});

const shiftRegion = (region, offset) => ({
  start: region.start + offset,
  end: region.end + offset,
});

/** A copied region as two findings, one on each file, or none when it is too small to matter. */
function describeRegion(pair, region, limits) {
  const here = measureLines(pair.tokens, region);
  const there = measureLines(pair.otherTokens, shiftRegion(region, pair.offset));
  const lineCounts = [here, there].map(span => span.to - span.from + 1);
  const isSmall =
    lineCounts.some(count => count < limits.minLines) ||
    countNames(pair.tokens, region) < limits.minNames;
  if (isSmall) return [];
  const tokens = region.end - region.start;
  return [
    { file: pair.file, lines: here, copyOf: { file: pair.otherFile, lines: there }, tokens },
    { file: pair.otherFile, lines: there, copyOf: { file: pair.file, lines: here }, tokens },
  ];
}

function findCopiesOfKind(sources, limits) {
  const tokensOf = new Map(sources.map(source => [source.file, source.tokens]));
  const runs = matchWindows(mapWindows(sources, limits.minTokens), limits.minTokens);
  return [...runs].flatMap(([key, starts]) => {
    const [file, otherFile, offset] = key.split(KEY_SEPARATOR);
    const pair = {
      file,
      otherFile,
      offset: Number(offset),
      tokens: tokensOf.get(file),
      otherTokens: tokensOf.get(otherFile),
    };
    return mergeStarts(starts, limits.minTokens).flatMap(region =>
      describeRegion(pair, region, limits)
    );
  });
}

/**
 * Copied code (FE-CQ-16, BE-CQ-15, QA-CQ-10): the same run of tokens in two places of the given
 * sources, in two files or twice in one. Each copy is reported on both files, so the file a task
 * changed carries a finding of its own. `sources`: [{ file, kind }]; `read(file)`: its text;
 * `thresholds`: per kind, overriding COPY_THRESHOLDS.
 */
export function findCopies({ sources, read, thresholds = {} }) {
  return Object.values(SourceKind)
    .flatMap(kind => {
      const tokenized = sources
        .filter(source => source.kind === kind)
        .map(source => ({ file: source.file, tokens: tokenize(read(source.file), kind) }));
      return findCopiesOfKind(tokenized, { ...COPY_THRESHOLDS[kind], ...thresholds[kind] });
    })
    .sort(
      (left, right) => left.file.localeCompare(right.file) || left.lines.from - right.lines.from
    );
}

/** What a repeated definition is: a name defined twice, one enum under two names, a copied sentence. */
export const RepeatKind = Object.freeze({
  Name: 'name',
  EnumValues: 'enum-values',
  Text: 'text',
});

/** `export function|const|class|enum|type|interface Name`: what a file defines for others. */
const DEFINITION =
  /^[ \t]*export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:abstract\s+)?(?:function\*?|const\s+enum|const|let|class|enum|type|interface)\s+([A-Za-z_$][\w$]*)/gm;
const ENUM_BODY = /\benum\s+([A-Za-z_$][\w$]*)\s*\{([^}]*)\}/g;
const ENUM_VALUE = /=\s*(['"])([^'"]*)\1/g;
const QUOTED_TEXT = /(['"`])((?:(?!\1)[^\\\n])+)\1/g;
const MIN_ENUM_MEMBERS = 2;
/** A sentence a person reads (a message, a label, a description): words, not a key or a path. */
const MIN_SENTENCE_WORDS = 4;
const isSentence = text =>
  text.trim().split(/\s+/).length >= MIN_SENTENCE_WORDS &&
  !text.includes('${') &&
  /\p{L}{3,}/u.test(text);

const listDefinitions = text =>
  [...text.matchAll(DEFINITION)].map(match => ({
    kind: RepeatKind.Name,
    key: match[1],
    name: match[1],
    index: match.index,
  }));

const listEnumValueSets = text =>
  [...text.matchAll(ENUM_BODY)]
    .map(match => ({
      match,
      values: [...match[2].matchAll(ENUM_VALUE)].map(value => value[2]).sort(),
    }))
    .filter(({ values }) => values.length >= MIN_ENUM_MEMBERS)
    .map(({ match, values }) => ({
      kind: RepeatKind.EnumValues,
      key: values.join('|'),
      name: match[1],
      index: match.index,
    }));

/** A file of texts a person reads (FE-NAME-05): its every text is a label, however short. */
const TEXT_FILE = /\.constants\.ts$/;
/**
 * A short label of a texts file — «Скасувати», «Спробувати ще раз», "Try again": it starts with a
 * capital and has a word, so a class list or a key never counts (run-8: 59 labels in two files
 * passed the four-word floor).
 */
const isLabel = text => /^\p{Lu}/u.test(text) && /\p{L}{3,}/u.test(text) && !text.includes('${');

const listSentences = (text, file = '') =>
  [...text.matchAll(QUOTED_TEXT)]
    .filter(match => isSentence(match[2]) || (TEXT_FILE.test(file) && isLabel(match[2])))
    .map(match => ({ kind: RepeatKind.Text, key: match[2], name: match[2], index: match.index }));

/** The definitions of one file, the first place of each key only (a TypeBox schema and its type share a name). */
function listFileDefinitions(file, source, ignored) {
  const code = withoutComments(source);
  const entries = [
    ...listDefinitions(code).filter(entry => !ignored.has(entry.name)),
    ...listEnumValueSets(code),
    ...listSentences(code, file),
  ];
  const firstByKey = new Map();
  for (const entry of entries) {
    const id = `${entry.kind}${KEY_SEPARATOR}${entry.key}`;
    if (!firstByKey.has(id))
      firstByKey.set(id, { ...entry, id, file, line: lineOf(code, entry.index) });
  }
  return [...firstByKey.values()];
}

/** Places of one definition that count as repeats of `entry`: other files, outside its own home for names. */
function listRepeats(entry, group, homeOf) {
  const sharesHome = other =>
    entry.kind === RepeatKind.Name &&
    homeOf(other.file) !== null &&
    homeOf(other.file) === homeOf(entry.file);
  return group.filter(other => other.file !== entry.file && !sharesHome(other));
}

const describePlace = (entry, other) =>
  `${other.file}:${other.line}${other.name === entry.name ? '' : ` (${other.name})`}`;

/**
 * One name, one definition (FE-CQ-17, BE-CQ-16, QA-CQ-11): an exported name defined in two files,
 * an enum whose values another enum already has, a sentence (a message, a label, a description)
 * written in two files. `checked`: files whose definitions are judged; `known`: files that count
 * as the existing definition (generated API models) but are never reported; `ignoredNames`: names
 * a framework asks for in many files (a migration's `up`); `homeOf(file)`: the folder whose files
 * may share a name — a feature's route, service and repository each have `listRooms` — or null.
 */
export function findRepeatedDefinitions({
  checked,
  known = [],
  read,
  ignoredNames = [],
  homeOf = () => null,
}) {
  const ignored = new Set(ignoredNames);
  const reported = new Set(checked);
  const groups = new Map();
  for (const file of [...checked, ...known])
    for (const entry of listFileDefinitions(file, read(file), ignored))
      groups.set(entry.id, [...(groups.get(entry.id) ?? []), entry]);
  return [...groups.values()]
    .flatMap(group =>
      group
        .filter(entry => reported.has(entry.file))
        .map(entry => ({ entry, repeats: listRepeats(entry, group, homeOf) }))
        .filter(({ repeats }) => repeats.length > 0)
        .map(({ entry, repeats }) => ({
          file: entry.file,
          line: entry.line,
          kind: entry.kind,
          name: entry.name,
          others: repeats.map(other => describePlace(entry, other)),
        }))
    )
    .sort((left, right) => left.file.localeCompare(right.file) || left.line - right.line);
}

/** The finding's message for a copy: where the other copy is and where shared code belongs. */
export function describeCopy(found, { rule, home }) {
  const where = `${found.copyOf.file}:${found.copyOf.lines.from}-${found.copyOf.lines.to}`;
  return `lines ${found.lines.from}-${found.lines.to} repeat ${where} (${found.tokens} tokens): keep one copy — ${home} — and use it in both places (${rule})`;
}

const MAX_QUOTED = 60;
const REPEAT_ADVICE = {
  [RepeatKind.Name]: found =>
    `${found.name} is also defined in ${found.others.join(', ')}: define it once and import it`,
  [RepeatKind.EnumValues]: found =>
    `enum ${found.name} has the same values as ${found.others.join(', ')}: use that enum`,
  [RepeatKind.Text]: found =>
    `the text "${found.name.slice(0, MAX_QUOTED)}" is also written in ${found.others.join(', ')}: keep it in one constant`,
};

/** The finding's message for a repeated definition. */
export function describeRepeat(found, { rule, home }) {
  return `${REPEAT_ADVICE[found.kind](found)} — ${home} (${rule})`;
}
