// product-analyst / solution-architect: a question to the product owner is a business question.
// What the Factory has decided already (skill factory-defaults: formats, passwords, sign-in
// security, form fields) is never asked: such a question fails `question-scope` with the entry
// that answers it, and the agent reruns with that answer.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listQuestions, type AgentResult } from '../../runtime/provider.ts';
import { judgeProblems, type GateVerdict } from '../gates/verdict.ts';

/** One decided entry of the catalogue and the words a question about it would use. */
export interface DefaultEntry {
  readonly id: string;
  readonly title: string;
  readonly keywords: readonly string[];
}

const CATALOG_PATH = ['factory', 'core', 'skills', 'factory-defaults', 'SKILL.md'];
const ENTRY_HEADING = /^### (DEF-[A-Z]+-\d{2}) · (.+)$/;
const KEYWORDS_LINE = /^- Keywords: (.+)$/;
const KEYWORD_SEPARATOR = ',';
/** Keywords match whole words only: `hash` is not found in `hashtag`. */
const WORD_CHAR = '[a-z0-9]';

/** Lower case, and one spelling of e-mail, so that `E-mail format` and `email format` match. */
const normalizeText = (text: string): string => text.toLowerCase().replace(/e-mail/g, 'email');

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildWordPattern = (word: string): RegExp =>
  new RegExp(`(?<!${WORD_CHAR})${escapeRegExp(word)}(?!${WORD_CHAR})`);

/** A keyword is found when each of its words is in the question, in any order. */
const containsKeyword = (text: string, keyword: string): boolean => {
  const words = normalizeText(keyword).split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every(word => buildWordPattern(word).test(text));
};

/** Reads the entries of `factory-defaults`: their ids, titles and keywords. */
export function readDefaultsCatalog(factoryRoot: string): DefaultEntry[] {
  const file = join(factoryRoot, ...CATALOG_PATH);
  if (!existsSync(file)) return [];
  const entries: { id: string; title: string; keywords: string[] }[] = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const heading = ENTRY_HEADING.exec(line.trim());
    if (heading) entries.push({ id: heading[1] ?? '', title: heading[2] ?? '', keywords: [] });
    const keywords = KEYWORDS_LINE.exec(line.trim());
    if (keywords && entries.length)
      entries[entries.length - 1]?.keywords.push(
        ...(keywords[1] ?? '').split(KEYWORD_SEPARATOR).map(keyword => keyword.trim())
      );
  }
  return entries;
}

/** The entry that already answers a question, or null when it is a question for the owner. */
export function findDecidingEntry(
  question: string,
  catalog: readonly DefaultEntry[]
): DefaultEntry | null {
  const text = normalizeText(question);
  return (
    catalog.find(entry => entry.keywords.some(keyword => containsKeyword(text, keyword))) ?? null
  );
}

export function checkQuestionScope(
  result: Pick<AgentResult, 'questions' | 'openQuestions'>,
  catalog: readonly DefaultEntry[]
): GateVerdict {
  const questions = listQuestions(result);
  const problems = questions.flatMap(question => {
    const entry = findDecidingEntry(question.text, catalog);
    return entry
      ? [
          `${question.id} is decided already: ${entry.id} ${entry.title} (skill factory-defaults) — use its value and remove the question`,
        ]
      : [];
  });
  return judgeProblems(
    problems,
    () => `${questions.length} question(s) for the owner, none about a factory default`
  );
}
