// Keep the acceptance standard in the prompt; full references remain read-only on demand.
import { readText, estimateTokens, type ContextSource } from './context-source.ts';

/** Notes of where a rule came from (`- **Kept:**`, `- **Fixed (run-3):**`): history, not the rule. */
const HISTORY_NOTE = /^- \*\*(Kept|Fixed)\b.*$\n?/gm;

const removeHistoryNotes = (block: string): string =>
  block
    .replace(HISTORY_NOTE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** Full review rules, full explicitly referenced auto rules, short reminders for the rest. */
export function projectConventions(
  source: ContextSource,
  skills: string,
  reviewer = false
): ContextSource {
  const text = source.file ? readText(source.file) : '';
  const matches = [...text.matchAll(/^### ((?:FE|BE|QA)-[A-Z]+-\d+) · (auto|review)\s*$/gm)];
  if (!matches.length) return { ...source, content: '', tokens: 0 };
  const referenced = new Set(
    [...skills.matchAll(/\b(?:FE|BE|QA)-[A-Z]+-\d+\b/g)].map(match => match[0])
  );
  for (const match of skills.matchAll(/((?:FE|BE|QA)-[A-Z]+-)(\d+)\s*[–—…]\s*\1(\d+)/g)) {
    for (let value = Number(match[2]); value <= Number(match[3]); value++)
      referenced.add(`${match[1]}${String(value).padStart(2, '0')}`);
  }
  const blocks = matches.map((match, index) => {
    const block = text
      .slice(match.index, matches[index + 1]?.index ?? text.length)
      .replace(/\n---\n[\s\S]*$/, '')
      .trim();
    if (match[2] === 'review') return block;
    if (!reviewer && referenced.has(match[1] ?? '')) return removeHistoryNotes(block);
    const paragraph = block.split(/\n\s*\n/)[1] ?? '';
    const reminder = paragraph.split(/(?<=[.!?])\s/)[0] ?? paragraph;
    return `${match[0].trim()}\n\n${reminder}`;
  });
  const content = [text.split('\n')[0], ...blocks].join('\n\n');
  return { ...source, content, tokens: estimateTokens(content) };
}

/** The builder resolved the index already: do not paste every unrelated kind into each run. */
export function projectSkillIndex(
  source: ContextSource,
  kind: string,
  skills: readonly string[]
): ContextSource {
  const content = `# Skills selected for this task\n\nKind: ${kind}.\nRequired skills: ${skills.join(', ')}.\nThe selected skill texts follow. The full index is a reference for additional work within this task: read it and the additional skills only when needed; do not expand product scope.`;
  return { ...source, content, tokens: estimateTokens(content) };
}

/** The `## Checklist …` section of a skill: what its reader checks before finishing; empty without one. */
export function readChecklist(skillText: string): string {
  return /^## Checklist[^\n]*\n([\s\S]*?)(?=\n## |(?![\s\S]))/m.exec(skillText)?.[1]?.trim() ?? '';
}

/**
 * What the executor checked before it finished, for its reviewer: the skills it worked with and
 * their checklists, so both judge by the same points (run-4: 37% of the major review findings
 * named a rule none of the executor's skills mentioned, case 46).
 */
export function projectExecutorChecklists(
  index: ContextSource,
  checklists: readonly { readonly skill: string; readonly checklist: string }[]
): ContextSource {
  const content = [
    '# What the executor checked before finishing',
    `Skills the executor worked with: ${checklists.map(entry => entry.skill).join(', ')}.`,
    ...checklists
      .filter(entry => entry.checklist)
      .map(entry => `## ${entry.skill}\n\n${entry.checklist}`),
  ].join('\n\n');
  return { ...index, ref: 'executor checklists', content, tokens: estimateTokens(content) };
}

/** The layer name of the defaults every reviewer applies besides its stack's layer. */
export const REVIEWERS_LAYER = 'reviewers';
/** The layer name of the defaults of how the product looks: the design review applies them too. */
export const DESIGNER_LAYER = 'designer';

/** The skill of the Factory's decided technical defaults (core). */
export const FACTORY_DEFAULTS_SKILL = 'factory-defaults';
const FRONTMATTER = /^---\n[\s\S]*?\n---\n/;
const ENTRY_HEADING = /^### DEF-/;
const SECTION_HEADING = /^## /;
const LAYERS_LINE = /^- Layers: ([^.]+)\./;
/** Lines for the question gate and for people, not for an agent that builds. */
const GATE_LINES = /^- (Layers|Keywords):/;

/** The catalogue cut at its headings: the text before the first section, then each section's blocks. */
function splitDefaults(body: string): { head: string[]; sections: string[][][] } {
  const head: string[] = [];
  const sections: string[][][] = [];
  for (const line of body.split('\n')) {
    if (SECTION_HEADING.test(line)) sections.push([[line]]);
    else if (ENTRY_HEADING.test(line)) sections.at(-1)?.push([line]);
    else if (sections.length) sections.at(-1)?.at(-1)?.push(line);
    else head.push(line);
  }
  return { head, sections };
}

/** Whether an entry's `- Layers:` line names one of the layers. */
const appliesTo = (entry: readonly string[], layers: readonly string[]): boolean =>
  entry.some(line =>
    (LAYERS_LINE.exec(line)?.[1] ?? '')
      .split(',')
      .map(name => name.trim())
      .some(name => layers.includes(name))
  );

const formatBlock = (lines: readonly string[]): string =>
  lines
    .filter(line => !GATE_LINES.test(line))
    .join('\n')
    .trim();

/**
 * The defaults the layers apply (an executor's layer; a reviewer's layer and `reviewers`), with
 * their values only: the sources and the question keywords stay for the analyst, the architect and
 * the question gate.
 */
export function projectFactoryDefaults(
  source: ContextSource,
  layer: string | readonly string[],
  /** A layer every kept default must name too: QA of an API reads what QA and the backend share. */
  shared?: string
): ContextSource {
  const layers = typeof layer === 'string' ? [layer] : layer;
  const body = (source.file ? readText(source.file) : '').replace(FRONTMATTER, '');
  const { head, sections } = splitDefaults(body);
  const kept = sections
    .map(([heading = [], ...entries]) => ({
      heading,
      entries: entries.filter(
        entry => appliesTo(entry, layers) && (!shared || appliesTo(entry, [shared]))
      ),
    }))
    .filter(section => section.entries.length);
  const content = [
    head.join('\n').trim(),
    ...kept.flatMap(section => [formatBlock(section.heading), ...section.entries.map(formatBlock)]),
  ].join('\n\n');
  return { ...source, content, tokens: estimateTokens(content) };
}

const ENTRY_TITLE = /^### (DEF-[A-Z]+-\d{2}) · (.+)$/;
const KEYWORDS_LINE = /^- Keywords: (.+)$/;
const KEYWORD_SEPARATOR = ',';
const INDEX_SEPARATOR = '; ';

/** The question words of one entry's `- Keywords:` lines. */
const readKeywords = (entry: readonly string[]): string[] =>
  entry.flatMap(line => KEYWORDS_LINE.exec(line)?.[1]?.split(KEYWORD_SEPARATOR) ?? []);

/** `- DEF-ACC-07 Verification code — verification code; confirmation code`, or nothing without words. */
function describeQuestionWords(entry: readonly string[]): string[] {
  const title = ENTRY_TITLE.exec(entry[0] ?? '');
  const words = readKeywords(entry).map(word => word.trim());
  return title && words.length
    ? [`- ${title[1]} ${title[2]} — ${words.join(INDEX_SEPARATOR)}`]
    : [];
}

/** An entry or a heading without its question words. */
const dropKeywords = (block: readonly string[]): string =>
  block
    .filter(line => !KEYWORDS_LINE.test(line))
    .join('\n')
    .trim();

const QUESTION_INDEX_HEADING = '## Before you ask the owner';
const QUESTION_INDEX_RULE =
  'The gate `question-scope` reads every question of your result (`questions` and `openQuestions`). ' +
  'A question that has all the words of one phrase below is decided already, and the whole attempt is returned. ' +
  'Before you return the result, check each question against this list: when it matches, use the entry’s value, ' +
  'write it where the question was, and drop the question.';

/**
 * The whole catalogue for a role that asks the owner (the analyst, the architect): the question words
 * of every entry come first, as one list to check each question against (run-9: two attempts were
 * lost on questions the catalogue had answered), and are not repeated under the entries.
 */
export function projectDefaultsForQuestions(source: ContextSource): ContextSource {
  const body = (source.file ? readText(source.file) : '').replace(FRONTMATTER, '');
  const { head, sections } = splitDefaults(body);
  const index = [
    QUESTION_INDEX_HEADING,
    QUESTION_INDEX_RULE,
    sections.flatMap(([, ...entries]) => entries.flatMap(describeQuestionWords)).join('\n'),
  ];
  const entries = sections.flat().map(dropKeywords);
  const content = [head.join('\n').trim(), ...index, ...entries].join('\n\n');
  return { ...source, content, tokens: estimateTokens(content) };
}
