// Reads JUnit XML, the report format both pytest (--junitxml) and Playwright
// (junit reporter) write. The QA gates need only test identity and outcome, so
// this is a small tolerant reader, not a general XML parser.

export enum TestOutcome {
  Passed = 'passed',
  Failed = 'failed',
  Error = 'error',
  Skipped = 'skipped',
}

/** The child element of a <testcase> that says how it ended; none means it passed. */
const OUTCOME_OF_ELEMENT: Readonly<Record<string, TestOutcome>> = {
  failure: TestOutcome.Failed,
  error: TestOutcome.Error,
  skipped: TestOutcome.Skipped,
};
const MESSAGE_LENGTH = 300;

export interface TestCase {
  /** pytest: function name; Playwright: test title (with describe titles joined by " › "). */
  readonly name: string;
  /** pytest: dotted module path; Playwright: spec file. */
  readonly classname: string;
  readonly outcome: TestOutcome;
  /** First line of the failure or error message. */
  readonly message: string;
}

const decode = (text: string): string =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, otherText: string) => String.fromCodePoint(Number(otherText)))
    .replace(/&amp;/g, '&');

const readAttribute = (tag: string, name: string): string =>
  decode(new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? '');

const TEST_CASE = /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g;
/** The element that says how a test case ended: its message attribute or its text. */
const OUTCOME_ELEMENT = /<(failure|error|skipped)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/;

/** First line of a failure or error message. */
function readMessage(element: RegExpExecArray | null): string {
  if (!element) return '';
  const text = readAttribute(element[2] ?? '', 'message') || decode(element[4] ?? '');
  return text.trim().split('\n')[0]?.slice(0, MESSAGE_LENGTH) ?? '';
}

function readCase(match: RegExpMatchArray): TestCase {
  const open = match[1] ?? '';
  const element = OUTCOME_ELEMENT.exec(match[3] ?? '');
  return {
    name: readAttribute(open, 'name'),
    classname: readAttribute(open, 'classname'),
    outcome: OUTCOME_OF_ELEMENT[element?.[1] ?? ''] ?? TestOutcome.Passed,
    message: readMessage(element),
  };
}

export function parseJUnit(xml: string): TestCase[] {
  return [...xml.matchAll(TEST_CASE)].map(readCase);
}

/** A Playwright tag in a title (`… @BKG-AUTH-001`): Playwright moves it out of the reported name. */
const TAG_TOKEN = /(?:^|\s)@\S+/g;
const SPACES = /\s+/g;

/** The title as a report names it: without tags, spaces collapsed (run-4, case 12). */
export const removeTags = (title: string): string =>
  title.replace(TAG_TOKEN, ' ').replace(SPACES, ' ').trim();

/**
 * True when a reported test name refers to this case: exact, the title without describe prefixes,
 * or `classname::name`. Tags are ignored on both sides: the code's title has them, the report does not.
 */
export function isSameTest(reported: string, testCase: TestCase): boolean {
  const title = removeTags(reported);
  const name = removeTags(testCase.name);
  return (
    name === title || name.endsWith(` › ${title}`) || `${testCase.classname}::${name}` === title
  );
}
