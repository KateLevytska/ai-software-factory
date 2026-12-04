// designer: a block of markup drawn twice is a component the design system lacks (run-8: the
// search form of the hotels page was copied into each of its six states, and the frontend built
// it twice). Finds runs of plain elements (not ht-* components) that repeat across the screens,
// or within one, in the same order with the same classes.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentResult } from '../../runtime/provider.ts';
import { judgeProblems, type GateVerdict } from '../gates/verdict.ts';
import { COMPONENTS_FILE, MOCKUP_FILE, listChangedMockups } from './mockup-gates.ts';

/** How many plain elements in a row make a block worth a component. */
export const MIN_REPEATED_ELEMENTS = 10;
/** How many places a finding names. */
const MAX_PLACES = 3;
const OPENING_TAG = /<([a-z][a-z0-9-]*)\b([^>]*)>/gi;
const CLASS_VALUE = /\bclass\s*=\s*"([^"]*)"/i;
/** A component of the design system: a custom element (ht-button). */
const isComponentTag = (tag: string): boolean => tag.includes('-');
/** A variable's mark in a text (DEF-DS-06): text, not drawn structure, so never part of a block. */
const isTextMark = (tag: string): boolean => tag.toLowerCase() === 'data';
/** The page's head: never content. */
const HEAD = /<head\b[\s\S]*?<\/head>/i;
const MOCKUPS_FOLDER = 'frontend/public/mockups';
/**
 * The prototype's entry page: a list of links to the screens, not a screen of the product. Its list
 * grows with every screen, and a component made for it would be one the product never shows
 * (run-11: D-09 was refused for the index's list and added ht-index-link to the design system).
 */
const INDEX_FILE = `${MOCKUPS_FOLDER}/index.html`;

/** A plain element as it is drawn: its tag and its classes, in any order. */
interface Element {
  readonly key: string;
  readonly line: number;
}

/** Where a block of elements starts. */
interface Place {
  readonly file: string;
  readonly index: number;
  readonly line: number;
}

const countLines = (text: string, index: number): number => text.slice(0, index).split('\n').length;

function describeElement(tag: string, attributes: string): string {
  const classes = (CLASS_VALUE.exec(attributes)?.[1] ?? '').split(/\s+/).filter(Boolean).sort();
  return [tag.toLowerCase(), ...classes].join('.');
}

/** The page's elements in order; components cut a block, since they are already shared. */
function listElements(text: string): (Element | null)[] {
  const body = text.replace(HEAD, match => '\n'.repeat(match.split('\n').length - 1));
  return [...body.matchAll(OPENING_TAG)]
    .filter(match => !isTextMark(match[1] ?? ''))
    .map(match => {
      const tag = match[1] ?? '';
      if (isComponentTag(tag) || tag.toLowerCase() === 'template') return null;
      return { key: describeElement(tag, match[2] ?? ''), line: countLines(body, match.index) };
    });
}

/** Every run of MIN_REPEATED_ELEMENTS plain elements, by what it draws. */
function collectBlocks(
  file: string,
  elements: readonly (Element | null)[],
  blocks: Map<string, Place[]>
) {
  for (let start = 0; start + MIN_REPEATED_ELEMENTS <= elements.length; start += 1) {
    const run = elements.slice(start, start + MIN_REPEATED_ELEMENTS);
    if (run.some(element => element === null)) continue;
    const key = run.map(element => element!.key).join(' ');
    const places = blocks.get(key) ?? [];
    blocks.set(key, [...places, { file, index: start, line: run[0]!.line }]);
  }
}

/** The places of a block that another, not overlapping place repeats: the block drawn twice. */
const listCopies = (places: readonly Place[]): Place[] =>
  places.filter(place =>
    places.some(
      other =>
        other !== place &&
        (other.file !== place.file || Math.abs(other.index - place.index) >= MIN_REPEATED_ELEMENTS)
    )
  );

const coverPositions = (place: Place): string[] =>
  Array.from(
    { length: MIN_REPEATED_ELEMENTS },
    (_, offset) => `${place.file}:${place.index + offset}`
  );

/**
 * One finding per copied block: the windows of a longer copied run overlap the block already
 * reported, so they are the same finding. Only blocks the task's own screens take part in count.
 */
function describeCopies(
  blocks: ReadonlyMap<string, Place[]>,
  changed: ReadonlySet<string>
): string[] {
  const covered = new Set<string>();
  const findings: string[] = [];
  for (const places of blocks.values()) {
    const copies = listCopies(places);
    if (copies.length < 2 || !copies.some(place => changed.has(place.file))) continue;
    const isReported = copies.every(place =>
      coverPositions(place).some(position => covered.has(position))
    );
    copies.flatMap(coverPositions).forEach(position => covered.add(position));
    if (isReported) continue;
    const where = copies
      .slice(0, MAX_PLACES)
      .map(place => `${place.file}:${place.line}`)
      .join(', ');
    findings.push(
      `the same block of ${MIN_REPEATED_ELEMENTS}+ elements is drawn ${copies.length} times (${where}); make it a component of components.html and use it`
    );
  }
  return findings;
}

/** Every screen of the prototype on disk (a copy may be in a screen another task drew); not its index. */
function listScreens(root: string): string[] {
  const folder = join(root, MOCKUPS_FOLDER);
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .map(name => `${MOCKUPS_FOLDER}/${name}`)
    .filter(path => MOCKUP_FILE.test(path) && path !== COMPONENTS_FILE && path !== INDEX_FILE)
    .sort();
}

export function checkMockupDuplicates(
  result: Pick<AgentResult, 'screenDesign' | 'changedFiles'>,
  root: string | null
): GateVerdict {
  if (!result.screenDesign || !root)
    return judgeProblems([], () => 'not a screen design with mockups to compare');
  const screens = listScreens(root);
  const blocks = new Map<string, Place[]>();
  for (const file of screens)
    collectBlocks(file, listElements(readFileSync(join(root, file), 'utf8')), blocks);
  return judgeProblems(
    describeCopies(blocks, new Set(listChangedMockups(result))),
    () => `${screens.length} screen(s): no block of markup drawn twice`
  );
}
