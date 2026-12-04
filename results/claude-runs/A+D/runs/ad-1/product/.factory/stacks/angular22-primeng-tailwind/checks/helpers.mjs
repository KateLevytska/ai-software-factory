// The frontend's shared code as one index: every shared component with its tag, inputs, outputs
// and slots, and every export of shared/ and core/ with its parameters and the first sentence of
// its doc comment. A frontend run reads this in one call instead of opening each shared file to
// learn how it is used, and reuses a component, a helper or a constant instead of writing a
// second one (FE-CQ-05, FE-UI-05).
//
// Usage: node run.mjs --helpers [--only <part of a path, e.g. shared/ui>] [--project <app root, default src/app>]
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describeFile, listExports, readDoc, withDoc } from '../../../core/checks/export-index.mjs';

const SKIPPED = new Set(['node_modules', 'generated']);
const SHARED_FILE = /^(shared|core)\/.*\.ts$/;
const SPEC_FILE = /\.spec\.ts$/;

const DECORATOR = /^@(Component|Directive)\(/m;
const SELECTOR = /selector:\s*['"`]([^'"`]+)['"`]/;
const TEMPLATE_URL = /templateUrl:\s*['"`]([^'"`]+)['"`]/;
const CLASS_DECLARATION =
  /^export\s+(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)(?:<[^{]*?>)?(?:\s+extends\s+([A-Za-z_$][\w$]*))?/m;
const TAG_SELECTOR = /^[a-z][\w-]*$/;
/** `readonly variant = input(…)`, `input.required<…>()`, `model(…)`, `output<…>()`. */
const SIGNAL_MEMBER =
  /^\s+(?:public\s+)?(?:readonly\s+)?([A-Za-z_$][\w$]*)\s*=\s*(input|model|output)(\.required)?\s*[<(]/gm;
const SLOT = /<ng-content(?:\s+select="([^"]*)")?/g;
const DEFAULT_SLOT = 'default';
const REQUIRED_MARK = '*';

/** The component's template: its file beside the class, or the class text with an inline one. */
function readTemplate(text, file, root) {
  const url = TEMPLATE_URL.exec(text)?.[1];
  if (!url) return text;
  const path = join(root, dirname(file), url);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

const listSlots = template => [
  ...new Set([...template.matchAll(SLOT)].map(match => match[1] ?? DEFAULT_SLOT)),
];

/** What a class takes and gives: its signal inputs and models (`*`: required), outputs and slots. */
function describeParts(text, template) {
  const members = [...text.matchAll(SIGNAL_MEMBER)];
  const pick = kinds =>
    members
      .filter(member => kinds.includes(member[2]))
      .map(member => `${member[1]}${member[3] ? REQUIRED_MARK : ''}`);
  return [
    ['inputs', pick(['input', 'model'])],
    ['outputs', pick(['output'])],
    ['slots', listSlots(template)],
  ]
    .filter(([, names]) => names.length)
    .map(([label, names]) => `${label}: ${names.join(', ')}`);
}

/**
 * `<ht-button> Button — inputs: variant, busy; slots: default, [slot=icon] — doc`. A base class of
 * components (no selector) is `class BaseFieldControl — inputs: label*, …`; a component that
 * extends one names it, since its inputs are the base's too.
 */
function describeComponent(text, file, root) {
  const decorator = DECORATOR.exec(text);
  const declared = CLASS_DECLARATION.exec(text);
  if (!decorator || !declared) return null;
  const selector = SELECTOR.exec(text)?.[1];
  const parts = describeParts(text, selector ? readTemplate(text, file, root) : '');
  const tag =
    selector && TAG_SELECTOR.test(selector)
      ? `<${selector}> `
      : selector
        ? `${selector} `
        : 'class ';
  const base = declared[2] ? ` extends ${declared[2]}` : '';
  const line = `${tag}${declared[1]}${base}${parts.length ? ` — ${parts.join('; ')}` : ''}`;
  return [`  ${withDoc(line, readDoc(text, decorator.index))}`];
}

/** The index as text: one block per shared file, in path order (`*` marks a required input). */
export const listHelpers = (appRoot, only = '') =>
  listExports(appRoot, {
    matches: file => SHARED_FILE.test(file) && !SPEC_FILE.test(file),
    skipped: SKIPPED,
    only,
    describe: (text, file, root) => describeComponent(text, file, root) ?? describeFile(text),
  });
