// Prints the product's config as TypeScript the way the stacks' Prettier writes it (single quotes,
// keys quoted only where needed, objects expanded, arrays on one line when they fit, trailing
// commas), so a generated file passes every layer's format gate without running Prettier.
import type { YamlValue } from '../quality/yaml-lite.ts';

const PRINT_WIDTH = 100;
const INDENT = '  ';
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** A string literal: single quotes unless the text has more of them than double quotes. */
export function printString(text: string): string {
  const json = JSON.stringify(text);
  const singles = (text.match(/'/g) ?? []).length;
  const doubles = (text.match(/"/g) ?? []).length;
  if (singles > doubles) return json;
  return `'${json.slice(1, -1).replaceAll('\\"', '"').replaceAll("'", "\\'")}'`;
}

const printKey = (key: string): string => (IDENTIFIER.test(key) ? key : printString(key));

function printScalar(
  value: Exclude<YamlValue, YamlValue[] | { [key: string]: YamlValue }>
): string {
  return typeof value === 'string' ? printString(value) : String(value);
}

function printArray(values: readonly YamlValue[], depth: number, prefixLength: number): string {
  if (!values.length) return '[]';
  const items = values.map(value => printValue(value, depth + 1, 0));
  const inline = `[${items.join(', ')}]`;
  const fits = !inline.includes('\n') && prefixLength + inline.length + 1 <= PRINT_WIDTH;
  if (fits) return inline;
  const inner = INDENT.repeat(depth + 1);
  return `[\n${items.map(item => `${inner}${item},`).join('\n')}\n${INDENT.repeat(depth)}]`;
}

function printObject(map: { [key: string]: YamlValue }, depth: number): string {
  const entries = Object.entries(map);
  if (!entries.length) return '{}';
  const inner = INDENT.repeat(depth + 1);
  const lines = entries.map(([key, value]) => {
    const prefix = `${inner}${printKey(key)}: `;
    return `${prefix}${printValue(value, depth + 1, prefix.length)},`;
  });
  return `{\n${lines.join('\n')}\n${INDENT.repeat(depth)}}`;
}

/** `prefixLength`: the characters before the value on its line, for the width of an inline array. */
export function printValue(value: YamlValue, depth = 0, prefixLength = 0): string {
  if (Array.isArray(value)) return printArray(value, depth, prefixLength);
  if (value !== null && typeof value === 'object') return printObject(value, depth);
  return printScalar(value);
}

const YAML_PLAIN = /^[A-Za-z0-9][\w .,/+-]*$/;

/** A YAML scalar the Factory's reader reads back as written. */
function printYamlScalar(value: YamlValue): string {
  if (typeof value !== 'string') return String(value);
  if (YAML_PLAIN.test(value) && value.trim() === value && !/^(true|false|null|-?\d)/.test(value))
    return value;
  return value.includes("'") ? `"${value}"` : `'${value}'`;
}

/** The reader has no `{}`: an empty map is left out. */
const isEmptyMap = (value: YamlValue): boolean =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  !Object.keys(value).length;

/** The product's variables as YAML of the subset the Factory reads (quality/yaml-lite). */
export function printYaml(map: { [key: string]: YamlValue }, depth = 0): string {
  const indent = INDENT.repeat(depth);
  return Object.entries(map)
    .filter(([, value]) => !isEmptyMap(value))
    .map(([key, value]) => {
      if (Array.isArray(value))
        return `${indent}${key}: [${value.map(printYamlScalar).join(', ')}]`;
      if (value !== null && typeof value === 'object')
        return `${indent}${key}:\n${printYaml(value, depth + 1)}`;
      return `${indent}${key}: ${printYamlScalar(value)}`;
    })
    .join('\n');
}
