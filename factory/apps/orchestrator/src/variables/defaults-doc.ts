// The values of the Factory's defaults, written into the skill factory-defaults from their one home
// (global.yaml, the domain's defaults.yaml): the agents read the same numbers the code gets from
// PRODUCT_CONFIG, and the text can never drift from them (owner's decision, 24.11).
import type { YamlValue } from '../quality/yaml-lite.ts';

export const DEFAULTS_SKILL = 'factory/core/skills/factory-defaults/SKILL.md';
const START = '<!-- product-variables:start (generated from the defaults; never edit by hand) -->';
const END = '<!-- product-variables:end -->';
const BLOCK = /<!-- product-variables:start[^>]*-->[\s\S]*?<!-- product-variables:end -->/;
/** A pipe inside a value would end its table cell. */
const PIPE = /\|/g;

type YamlMap = { [key: string]: YamlValue };

const isMap = (value: YamlValue): value is YamlMap =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * A list of single characters (a character set) is separated by spaces, so no character escapes
 * its neighbour (`\\` before `|` would end the table cell); any other list, by commas.
 */
function joinList(values: readonly YamlValue[]): string {
  const items = values.map(String);
  return items.join(items.every(item => item.length === 1) ? ' ' : ', ');
}

/** A value as inline code; one holding a backtick is fenced with two (`` a`b ``). */
function formatValue(value: YamlValue): string {
  const text = (Array.isArray(value) ? joinList(value) : String(value)).replace(PIPE, '\\|');
  return text.includes('`') ? `\`\` ${text} \`\`` : `\`${text}\``;
}

/** Every leaf of the values as a path of PRODUCT_CONFIG and its value. */
export function listValues(map: YamlMap, prefix = ''): [string, string][] {
  return Object.entries(map)
    .filter(([key]) => key !== 'version')
    .flatMap(([key, value]): [string, string][] => {
      const path = prefix ? `${prefix}.${key}` : key;
      return isMap(value) ? listValues(value, path) : [[path, formatValue(value)]];
    });
}

const HEADER: readonly [string, string] = ['`PRODUCT_CONFIG.`', 'Value'];

/** A markdown table with its columns padded, as Prettier writes it (the repository's format gate). */
function renderTable(rows: readonly [string, string][]): string {
  const cells = [HEADER, ...rows.map(([path, value]): [string, string] => [`\`${path}\``, value])];
  const widths = [0, 1].map(column => Math.max(...cells.map(row => [...row[column]!].length)));
  const pad = (text: string, column: number): string =>
    text + ' '.repeat(widths[column]! - [...text].length);
  const line = (row: readonly [string, string]): string =>
    `| ${pad(row[0], 0)} | ${pad(row[1], 1)} |`;
  const rule = `| ${widths.map(width => '-'.repeat(width)).join(' | ')} |`;
  return [line(HEADER), rule, ...cells.slice(1).map(line)].join('\n');
}

/** The block of the skill: the global values, then the domain's (under `domain.`). */
export function renderValuesBlock(global: YamlMap, domain: YamlMap): string {
  return [
    START,
    '',
    renderTable([...listValues(global), ...listValues(domain, 'domain')]),
    '',
    END,
  ].join('\n');
}

/** The skill with its block replaced; null when the skill has no block to replace. */
export function placeValuesBlock(skill: string, block: string): string | null {
  // A function, not a string: a value may hold `$`` ` or `$'`, which replace() would expand.
  return BLOCK.test(skill) ? skill.replace(BLOCK, () => block) : null;
}
