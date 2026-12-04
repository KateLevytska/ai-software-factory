// What a PrimeNG component lets a product style, read from the installed library itself: the
// parts its pass-through (`pt`) names, with what each is, and the attributes it sets by state
// (`data-p-checked`, `aria-pressed`). The designer names these parts in a library-based template
// and the frontend gives each part its classes, so neither guesses the library's DOM (run-12:
// 51 of the 79 FE-UI-05 findings were library-based components drawn as plain HTML that the
// library does not render).
//
// Usage: node run.mjs --pt p-selectbutton [--project <frontend root, default cwd>]
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE_PREFIX = 'p-';
const NESTED_PART = /^(\w+)PassThrough(?:<[^>]*>)?$/;
const PART = /(?:\/\*\*((?:[^*]|\*(?!\/))*)\*\/\s*)?^[ \t]+([A-Za-z_$][\w$]*)\?:\s*([^;]+);/gm;
const STATE_ATTRIBUTE =
  /\b(data-p-[a-z-]+|aria-(?:pressed|checked|selected|expanded|disabled|current|invalid))\b/g;
/** Attributes every component sets for its own bookkeeping: no state a design draws. */
const NOT_A_STATE = new Set([
  'data-p-icon',
  'data-p-hidden-accessible',
  'data-p-hidden-focusable',
  'data-p-maskable',
]);
const MAX_DEPTH = 2;

const toModule = base => base.slice(BASE_PREFIX.length).replaceAll('-', '').toLowerCase();
const readLibraryFile = (root, ...path) => {
  const file = join(root, 'node_modules', 'primeng', ...path);
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
};

/** The first sentence of a doc comment's body. */
function describeDoc(body = '') {
  const text = body
    .split('\n')
    .map(line => line.replace(/^\s*\*\s?/, ''))
    .filter(line => !line.trim().startsWith('@'))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /^(.*?[.!?])(\s|$)/.exec(text)?.[1] ?? text;
}

/** The body of `interface <Name>PassThroughOptions { … }` in a component's type file. */
function readOptionsBlock(types) {
  const start = /export interface \w+PassThroughOptions[^{]*\{/.exec(types);
  if (!start) return '';
  const from = start.index + start[0].length;
  const end = types.indexOf('\n}', from);
  return types.slice(from, end < 0 ? undefined : end);
}

/** The parts of a component's pass-through; a part that is another component brings that one's parts. */
function listModuleParts(root, module, depth = 1) {
  const types = readLibraryFile(root, 'types', `primeng-types-${module}.d.ts`);
  if (!types) return null;
  return [...readOptionsBlock(types).matchAll(PART)].flatMap(([, doc, name, type]) => {
    const nested = NESTED_PART.exec(type.trim())?.[1];
    const inner =
      nested && depth < MAX_DEPTH ? listModuleParts(root, nested.toLowerCase(), depth + 1) : null;
    const own = { name, doc: describeDoc(doc) };
    return inner ? [own, ...inner.map(part => ({ ...part, name: `${name}.${part.name}` }))] : [own];
  });
}

/** The attributes the component and the components it is made of set by state. */
function listStateAttributes(root, modules) {
  const found = modules.flatMap(module => {
    const code = readLibraryFile(root, 'fesm2022', `primeng-${module}.mjs`) ?? '';
    return [...code.matchAll(STATE_ATTRIBUTE)].map(match => match[1]);
  });
  return [...new Set(found)].filter(name => !NOT_A_STATE.has(name)).sort();
}

/** The component modules a pass-through reaches: its own and its nested ones (`pcToggleButton`). */
function listModules(root, module) {
  const types = readLibraryFile(root, 'types', `primeng-types-${module}.d.ts`) ?? '';
  const nested = [...readOptionsBlock(types).matchAll(PART)]
    .map(([, , , type]) => NESTED_PART.exec(type.trim())?.[1]?.toLowerCase())
    .filter(Boolean);
  return [...new Set([module, ...nested])];
}

/** `{ parts, states }` of a base (`p-selectbutton`), or null when the library has no such component. */
export function describePassThrough(projectRoot, base) {
  if (!base.startsWith(BASE_PREFIX)) return null;
  const module = toModule(base);
  const parts = listModuleParts(projectRoot, module);
  if (!parts) return null;
  return { parts, states: listStateAttributes(projectRoot, listModules(projectRoot, module)) };
}

/** The reference as text: one part per line, then the state attributes. */
export function printPassThrough(projectRoot, base) {
  const reference = describePassThrough(projectRoot, base);
  if (!reference)
    return `${base}: no such component in the installed PrimeNG (a base is p-<component>, e.g. p-select).`;
  return [
    `${base} — parts of its pass-through (pt), from the installed PrimeNG:`,
    ...reference.parts.map(part => `  ${part.name}${part.doc ? ` — ${part.doc}` : ''}`),
    `state attributes the library sets: ${reference.states.join(', ') || 'none'}`,
  ].join('\n');
}
