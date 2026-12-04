#!/usr/bin/env node
// Deterministic convention checks of the angular22-primeng-tailwind stack.
// Each check is named after the rule it enforces (conventions/*.md). They cover
// the "auto" rules that ESLint, the compiler and Prettier do not (see
// enforcement.json). Text-based on purpose: fast, dependency-free, explainable.
//
// Usage: node run.mjs [appDir=src/app] [--project <frontend root, default cwd>] [--json]
//        node run.mjs --helpers [--only <part of a path>] [appDir=src/app]  (the index of shared/ and core/)
//        node run.mjs --pt p-select  (the parts and state attributes of a PrimeNG component)
// Exit code 1 when there are findings.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  identifierSets,
  literalUnions,
  publicState,
  mappingSwitches,
  skippedTests,
  impurities,
  shortTemplateNames,
  nounNamedFunctions,
  unguardedImages,
  unusedExports,
  describeExportProblem,
} from '../../../core/checks/code-quality.mjs';
import {
  SourceKind,
  describeCopy,
  describeRepeat,
  findCopies,
  findRepeatedDefinitions,
} from '../../../core/checks/duplication.mjs';
import {
  buildImportGraph,
  createModuleResolver,
  describeCycle,
  findImportCycles,
  listReachedFiles,
  readProjectAliases,
} from '../../../core/checks/import-graph.mjs';
import { findRepeatedVariables } from '../../../core/checks/product-variables.mjs';
import { listHelpers } from './helpers.mjs';
import { printPassThrough } from './pass-through.mjs';

const STACK_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const KEBAB_SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED_CLASS =
  /\bexport\s+class\s+(Input|Output|Model|Component|Directive|Pipe|Service|Router|Route|Form|Select|Signal|Computed|Effect|Resource)\b/;
const PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const RAW_COLOR_RE = new RegExp(
  `(?:^|[\\s"'\`:])(?:[a-z-]+:)*(?:text|bg|border|ring|outline|fill|stroke|from|via|to|divide|placeholder|decoration|shadow|accent|caret)-(?:${PALETTE})-\\d{2,3}\\b`
);
const UI_ONLY_SERVICES = new Set([
  'ToastService',
  'ConfirmService',
  'ThemeService',
  'DestroyRef',
  'ElementRef',
]);
const NO_SPEC_NEEDED = [
  /\.(model|enum|constants|endpoints|config)\.ts$/,
  /\.routes\.ts$/,
  /(^|\/)app\.config\.ts$/,
  /(^|\/)main\.ts$/,
  /^core\/theme\//,
  /^shared\/api\/generated\//,
];

const GENERATED = /^shared\/api\/generated\//;

/** Source without comments, line breaks kept so line numbers stay right. */
export function withoutComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (m, p) => p + ' '.repeat(m.length - p.length));
}

/** Reads qualityGates numbers from stack.yaml (flat `key: number` lines). */
export function readGates(stackRoot = STACK_ROOT) {
  const gates = { maxComponentLines: 250, maxTemplateLines: 150, maxSpecLines: 600 };
  const file = join(stackRoot, 'stack.yaml');
  if (!existsSync(file)) return gates;
  for (const [, key, value] of readFileSync(file, 'utf8').matchAll(/^\s+(max\w+):\s*(\d+)/gm))
    gates[key] = Number(value);
  return gates;
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir).sort()) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const toPosix = p => p.split(sep).join('/');
const isSpec = f => f.endsWith('.spec.ts');
/**
 * Functions Angular registers by their role, named after it (FE-CQ-11): `authGuard` (CanActivateFn),
 * `errorInterceptor` (HttpInterceptorFn), `roomResolver` (ResolveFn), `adminMatcher` (CanMatchFn).
 */
const ANGULAR_ROLE_SUFFIXES = ['Guard', 'Interceptor', 'Resolver', 'Matcher'];
const lineOf = (text, index) => text.slice(0, index).split('\n').length;
/**
 * A constant named as a setting — a limit, a delay, an interval, rules, a URL, a time in ms
 * (FE-STRUCT-11, run-3 case 59). Units such as MS_PER_SECOND are not settings.
 */
const SETTING_CONSTANT =
  /^(?:export\s+)?const\s+((?:[A-Z0-9]+_)*(?:MAX|MIN|LIMIT|LIMITS|TIMEOUT|DELAY|INTERVAL|DEBOUNCE|RETRIES|TTL|RULES|SETTINGS|POLL|URL)(?:_[A-Z0-9]+)*|[A-Z0-9_]+_MS)\b/gm;

/** A pure-function file in a feature or in shared: utils/<name>.util.ts. */
const isUtil = file => /(^|\/)utils\/[^/]+\.util(\.spec)?\.ts$/.test(file);
const toCamelCase = name => name.replace(/-([a-z0-9])/g, (_, letter) => letter.toUpperCase());
const featureOf = rel => (rel.startsWith('feature/') ? rel.split('/')[1] : null);

/** The aliases FE-STRUCT-08 names, for a project whose tsconfig declares no "paths". */
const DEFAULT_ALIASES = {
  '@core/*': ['./src/app/core/*'],
  '@shared/*': ['./src/app/shared/*'],
  '@env/*': ['./src/environments/*'],
};

/**
 * The imports of an app file that resolve to a file, each with the app files it reaches: the
 * target and what its barrels re-export (run-3 review, case 71).
 */
function readReachedImports(ctx, file) {
  const graph = ctx.readGraph();
  return graph
    .get(join(ctx.appDir, file))
    .filter(entry => entry.target)
    .map(entry => ({
      ...entry,
      reached: listReachedFiles(graph, entry.target)
        .map(ctx.toAppPath)
        .filter(path => !path.startsWith('..')),
    }));
}

/** The import as written, and the file behind a barrel when that is where it leads. */
const describeImport = (entry, path) =>
  path === entry.reached[0] ? entry.spec : `${entry.spec} (re-exports ${path})`;

/** The first reached file that breaks a boundary, as a finding of the importing file. */
function findCrossing(file, entry, crosses, message) {
  const path = entry.reached.find(crosses);
  return path ? [{ file, line: entry.line, message: message(describeImport(entry, path)) }] : [];
}

/** Data access or navigation in a service's own file: HTTP, a resource, an API service, the router. */
const BACKED =
  /\bHttpClient\b|\bhttpResource\b|\bresource\(|\binject\(\s*(?:\w*Api\w*Service|Router|ActivatedRoute)\b/;

/**
 * Whether a service a component injects does data access or navigation (FE-SPLIT-02). A service
 * whose file cannot be found (a library, a path alias the check does not know) counts as one.
 */
function backedService(ctx, fromRel, text, name) {
  const spec = new RegExp(`import\\s*\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from\\s*'([^']+)'`).exec(
    text
  )?.[1];
  const file = spec ? ctx.resolveModule(join(ctx.appDir, fromRel), spec) : null;
  if (!file) return true;
  return BACKED.test(readFileSync(file, 'utf8'));
}

function classAttributes(html) {
  return [...html.matchAll(/\sclass="([^"]*)"/g)].map(m => ({
    value: m[1],
    line: lineOf(html, m.index),
  }));
}

const ARBITRARY_CLASS = /^[\w:-]*-\[[^\]]+\]/;
const MOCKUPS_DIR = 'public/mockups';
const approvedClasses = new Map();

/** The classes with an arbitrary value the designer's approved mockups carry (DEF-DS-07 takes them as they are). */
function listApprovedArbitraryClasses(projectRoot) {
  if (approvedClasses.has(projectRoot)) return approvedClasses.get(projectRoot);
  const dir = join(projectRoot, MOCKUPS_DIR);
  const pages = existsSync(dir) ? readdirSync(dir).filter(name => name.endsWith('.html')) : [];
  const classes = new Set(
    pages
      .flatMap(name => classAttributes(readFileSync(join(dir, name), 'utf8')))
      .flatMap(attribute => attribute.value.split(/\s+/))
      .filter(name => ARBITRARY_CLASS.test(name))
  );
  approvedClasses.set(projectRoot, classes);
  return classes;
}

/** The classes with an arbitrary value a template wrote itself: none of an approved mockup. */
function listOwnArbitraryClasses(value, ctx) {
  const approved = listApprovedArbitraryClasses(ctx.projectRoot);
  return value.split(/\s+/).filter(name => ARBITRARY_CLASS.test(name) && !approved.has(name));
}

/** Utility prefixes that set a colour, and the property each sets. */
const COLOUR_PROPERTY = { bg: 'background colour', text: 'text colour', border: 'border colour' };
/**
 * Semantic colour tokens of FE-TW-03 — the theme's and the surfaces' backgrounds the Factory generates
 * from product.variables.yaml (apps/orchestrator/src/variables) —, the primeui plugin's names and the CSS keywords.
 */
const COLOUR_TOKEN =
  /^(?:text(?:-secondary|-tertiary|-inverse)?|border|link|focus|background|canvas|header|footer|scrim|danger(?:-soft)?|success(?:-soft)?|warning(?:-soft)?|info(?:-soft)?|primary(?:-[\w-]+)?|surface(?:-[\w-]+)?|transparent|white|black|current|inherit)$/;
const OPENING_TAG = /<[a-z][\w-]*\b[^>]*>/g;
const CLASS_BINDING = /\[class\.([\w-]+)\]=/g;
const STATIC_CLASS = /\sclass="([^"]*)"/;
/** A PrimeNG button, as a directive or a component. */
const PRIME_BUTTON = /^<(?:p-button\b|[a-z][\w-]*\b[^>]*\spButton\b)/;
/** Classes that change a button's look rather than its place: height, corners, frame, fill, padding, text colour. */
const BUTTON_RESTYLE =
  /^(?:[a-z]+:)*(?:h|min-h|size|rounded|border|bg|p|px|py|ps|pe|pt|pb|shadow)(?:-|$)|^(?:[a-z]+:)*text-(?!(?:left|right|center|body|lead|sm|xs|base|lg)\b)[a-z]/;

/** The colour property an unprefixed utility sets (`bg-canvas` → background colour), or null. */
function readColourProperty(utility) {
  const match = /^(bg|text|border)-(.+)$/.exec(utility);
  if (!match || !COLOUR_TOKEN.test(match[2])) return null;
  return COLOUR_PROPERTY[match[1]];
}

/**
 * Elements where a `[class.x]` binding sets a colour the static `class` already sets: both
 * utilities apply and the stylesheet's order decides, not the condition (run-6: the current page of
 * the pager was white text on white).
 */
function findCompetingColours(html) {
  return [...html.matchAll(OPENING_TAG)].flatMap(tag => {
    const fixed = (STATIC_CLASS.exec(tag[0])?.[1] ?? '').split(/\s+/).filter(Boolean);
    const taken = new Map(fixed.map(utility => [readColourProperty(utility), utility]));
    return [...tag[0].matchAll(CLASS_BINDING)]
      .map(binding => ({ utility: binding[1], property: readColourProperty(binding[1]) }))
      .filter(bound => bound.property && taken.has(bound.property))
      .map(bound => ({
        index: tag.index,
        message: `[class.${bound.utility}] competes with "${taken.get(bound.property)}" for the ${bound.property}; give each state its whole look: [class]="state ? look.On : look.Off"`,
      }));
  });
}

/** Inline templates of a component plus its external html, for template checks. */
/** A currency symbol or word written into text: ₴, грн, UAH, EUR, €, $ before a number. */
const CURRENCY_WORD = /₴|грн\.?|\bUAH\b|\bEUR\b|€|\$\s?\d/g;
const CURRENCY_MESSAGE =
  'a currency written into the text; format the price with the shared price formatter in the product currency (DEF-PRC-01)';
const findCurrencyWords = text => [...text.matchAll(CURRENCY_WORD)].map(match => match.index);

/** An exported function: `export function name` or `export const name = (…) =>`. */
const EXPORTED_FUNCTION =
  /^export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^export\s+const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?\(/gm;

/** The first words of a file the Factory generates (product.config.ts, rule-id.enum.ts). */
const GENERATED_HEADER = '// Generated by the Factory';

/** What a template evaluates: a control-flow condition, a binding, an interpolation. */
const TEMPLATE_EXPRESSION =
  /@(?:if|else if|switch|for)\s*\(([^)]*(?:\([^)]*\)[^)]*)*)\)|\s\[[\w.-]+\]="([^"]*)"|\{\{([^}]*)\}\}/g;
/** A number other than 0, 1, 2 and -1, outside a string and a pipe's format argument. */
const MAGIC_NUMBER = /(?<![\w.'"$-])(?!(?:0|1|2)(?![\d.]))(\d+(?:\.\d+)?)(?![\w'"])/g;

function templatesOf(ctx) {
  const out = ctx.files
    .filter(f => f.endsWith('.html'))
    .map(f => ({ file: f, text: ctx.read(f), offset: 0 }));
  for (const f of ctx.ts) {
    const text = ctx.read(f);
    const m = /template:\s*(?:`([\s\S]*?)`|'([^']*)'|"([^"]*)")/.exec(text);
    if (m) out.push({ file: f, text: m[1] ?? m[2] ?? m[3], offset: lineOf(text, m.index) - 1 });
  }
  return out;
}

const VOID_ELEMENTS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

/**
 * Positions of `@if` blocks opened inside another `@if` block of a template (FE-CQ-03). The page
 * guard is allowed: an `@if` at the top level of the template (outside every element) that waits
 * for the page's data, e.g. `@if (snapshot(); as snap) { … }`. `@else` / `@else if` continue the
 * chain of their `@if`: a condition inside them is nested too.
 * `pageGuard`: whether the file may have one (only a routed page may, FE-CQ-03); any other
 * template has no such exception.
 */
export function nestedIfs(text, { pageGuard = true } = {}) {
  const out = [];
  const blocks = []; // open blocks: { kind: 'if' | 'other', guard }
  let elements = 0;
  const re =
    /@(if|else\s+if|else|for|switch|case|default|defer|placeholder|loading|error|empty)\b[^{]*\{|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*?(\/?)>|\{|\}/g;
  // Comments are not markup: blank them, keeping positions (and line numbers) right.
  const markup = text.replace(/<!--[\s\S]*?-->/g, c => c.replace(/[^\n]/g, ' '));
  for (const m of markup.matchAll(re)) {
    if (m[2]) {
      elements = Math.max(0, elements - 1);
      continue;
    }
    if (m[3]) {
      if (!m[4] && !VOID_ELEMENTS.has(m[3].toLowerCase())) elements++;
      continue;
    }
    if (m[0] === '}') {
      blocks.pop();
      continue;
    }
    if (m[0] === '{') {
      blocks.push({ kind: 'other', guard: false });
      continue;
    }
    const kind = m[1].replace(/\s+/g, ' ');
    const chain = kind === 'if' || kind === 'else if' || kind === 'else';
    if (kind === 'if' && blocks.some(b => b.kind === 'if' && !b.guard))
      out.push({ index: m.index });
    const enclosingIf = blocks.some(b => b.kind === 'if');
    // A guard: a top-level @if (not inside an element or another @if) and its @else branches.
    blocks.push({
      kind: chain ? 'if' : 'other',
      guard: pageGuard && chain && elements === 0 && !enclosingIf,
    });
  }
  return out;
}

/** Template text Angular evaluates on every change detection: event bindings `(x)="…"` blanked. */
const withoutEventBindings = html =>
  html.replace(/\s\([\w.-]+\)="[^"]*"/g, binding => binding.replace(/[^\n]/g, ' '));

/** The start of a call in a template: `name(` not preceded by `@` (control flow) and not a word of text. */
const TEMPLATE_CALL = /(?<![@\w$.])(\.?)([A-Za-z_$][\w$]*)\(/g;
const TEMPLATE_ALLOWED = new Set(['$any']);

/** Methods and function-valued fields of a component class: calling them in a template runs them on every check. */
function listComponentMethods(text) {
  const declared = [
    ...text.matchAll(
      /^\s+(?:(?:protected|private|public|readonly|async)\s+)*([A-Za-z_$][\w$]*)\s*(?:<[^>]*>)?\(/gm
    ),
  ]
    .map(found => found[1])
    .filter(
      name => !['constructor', 'if', 'for', 'while', 'switch', 'return', 'catch'].includes(name)
    );
  const arrows = [
    ...text.matchAll(
      /^\s+(?:(?:protected|private|public|readonly)\s+)*([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s*)?\([^)]*\)\s*(?::[^=]+)?=>/gm
    ),
  ].map(found => found[1]);
  return new Set([...declared, ...arrows]);
}

/** The component class next to a template (`x.html` → `x.ts`), or null. */
function readComponentOf(ctx, htmlFile) {
  const tsFile = htmlFile.replace(/\.html$/, '.ts');
  return ctx.ts.includes(tsFile) ? ctx.read(tsFile) : null;
}

/** The arguments of the call whose `(` is at `open`: the text up to the matching `)`. */
function readCallArguments(code, open) {
  let depth = 0;
  for (let index = open; index < code.length; index++) {
    if (code[index] === '(') depth++;
    else if (code[index] === ')' && --depth === 0) return code.slice(open + 1, index);
  }
  return '';
}

/** FE-PERF-01: method calls in a template, outside event bindings; signal reads `x()` pass. */
function findTemplateCalls(html, methods) {
  const code = withoutEventBindings(html);
  return [...code.matchAll(TEMPLATE_CALL)]
    .map(found => ({
      name: found[2],
      dot: found[1],
      index: found.index,
      args: readCallArguments(code, found.index + found[0].length - 1),
    }))
    .filter(call => !TEMPLATE_ALLOWED.has(call.name))
    .filter(call => call.args.trim() !== '' || (!call.dot && methods.has(call.name)));
}

/** A component method (not a computed): `name(…) {` at the class level. */
const COMPONENT_METHOD =
  /^ {2}(?:(?:protected|private|async)\s+)*([a-z][\w$]*)\s*\([^)]*\)\s*(?::[^{]+)?\{/gm;
/** Logic a component hands to a service or a util: loops, pipelines over data, switches. */
const COMPONENT_LOGIC =
  /\bfor\s*\(|\bwhile\s*\(|\.(?:map|filter|reduce|flatMap|sort)\(|\bswitch\s*\(/;
const MAX_COMPONENT_BRANCHES = 2;

/** The body of the block whose `{` is the first one from `start`. */
function readBlock(text, start) {
  const open = text.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < text.length; index++) {
    if (text[index] === '{') depth++;
    else if (text[index] === '}' && --depth === 0) return text.slice(open, index + 1);
  }
  return text.slice(open);
}

/** FE-COMP-10: component methods that compute instead of showing and delegating. */
function findComponentLogic(text) {
  return [...text.matchAll(COMPONENT_METHOD)]
    .map(found => ({ name: found[1], index: found.index, body: readBlock(text, found.index) }))
    .filter(
      method =>
        COMPONENT_LOGIC.test(method.body) ||
        (method.body.match(/\bif\s*\(/g) ?? []).length > MAX_COMPONENT_BRANCHES
    );
}

// --- checks ---------------------------------------------------------------

/** Where code shared by two places of the app belongs (FE-CQ-16, FE-CQ-17). */
const FE_SHARED_HOME =
  'a presentational component in shared/ui, a pure util in shared/utils, a text in the feature constants or shared/config';
const isTemplateFile = file => file.endsWith('.html');

/** A route path built as a string from the route enum: `/${AppRoute.Home}` or '/' + AppRoute.Home. */
const ROUTE_BUILT_AS_STRING =
  /`\/\$\{\s*(?:AppRoute|APP_ROUTES|[\w.]*[Rr]outes?)\b[^`]*`|['"]\/['"]\s*\+\s*(?:AppRoute|APP_ROUTES|[\w.]*[Rr]outes?)\b/g;

/** The one place that builds a URL string from a route (buildRouteUrl). */
const ROUTE_BUILDER_HOME = /^core\/routing\//;

/** One finding per line: a navigation by a built string matches two patterns. */
function removeSameLine(text, found) {
  const lines = new Set();
  return found.filter(match => {
    const line = lineOf(text, match.index);
    if (lines.has(line)) return false;
    lines.add(line);
    return true;
  });
}

/** A service of a feature: everything named *service.ts outside core/ and shared/services/ (FE-DATA-06). */
const isFeatureService = file =>
  /service\.ts$/.test(file) && !isSpec(file) && !/^(?:core|shared\/services)\//.test(file);
const SERVICE_SIDE_EFFECT =
  /\binject\(\s*(?:Router|MessageService|ToastService|ConfirmService)\s*\)|\.subscribe\(/g;
/** PrimeNG's message services, imported directly (FE-PRIME-06). */
const PRIME_MESSAGE_IMPORT =
  /import\s*\{[^}]*\b(?:MessageService|ConfirmationService)\b[^}]*\}\s*from\s*['"]primeng\/api['"]/g;
const mayImportPrimeMessages = file => /^shared\/services\//.test(file) || file === 'app.config.ts';
/** A dark-mode variant or selector; allowed once the app has a theme switch (FE-CQ-18). */
const DARK_VARIANT = /\bdark:[\w[-]/g;
const DARK_SELECTOR = /(?:^|[\s,>+~(])\.dark\b/gm;
const hasThemeSwitch = ctx => ctx.files.some(file => /^core\/theme\/theme-switch/.test(file));

/** The one mock interceptor the stack's skill fe-contract-mocks prescribes (app-relative). */
const MOCK_INTERCEPTOR = 'core/http/mock.interceptor.ts';

/** Members of AppRoute whose path is empty (the home page): `Home = ''`. */
function listEmptyRoutes(ctx) {
  const enumFile = ctx.ts.find(f => /app-route\.enum\.ts$/.test(f));
  if (!enumFile) return [];
  return [...ctx.read(enumFile).matchAll(/(\w+)\s*=\s*''/g)].map(m => m[1]);
}

/**
 * `['/', AppRoute.Home]` with `Home = ''`: the empty command becomes an empty segment that no route
 * matches, while the href still reads `/` (run-6: the logo did not lead home). The home page is `['/']`.
 */
function findEmptyHomeCommands(ctx) {
  const names = listEmptyRoutes(ctx);
  if (!names.length) return [];
  const command = new RegExp(`'/'\\s*,\\s*\\w+\\.(?:${names.join('|')})\\b`, 'g');
  const sources = [
    ...ctx.ts.filter(f => !isSpec(f)).map(f => ({ file: f, text: ctx.read(f), offset: 0 })),
    ...templatesOf(ctx),
  ];
  return sources.flatMap(({ file, text, offset }) =>
    [...text.matchAll(command)].map(m => ({
      file,
      line: offset + lineOf(text, m.index),
      message: `${m[0]}: the home page's path is empty, so this command adds an empty segment no route matches; link and redirect home with ['/']`,
    }))
  );
}

/** The brand's icon folder of the frontend: the icon component draws every icon from it, by name. */
const ICONS_FOLDER = 'public/brand/icons';
/** An icon a template names: <ht-icon name="…"> or a component's icon="…" input. */
const NAMED_ICON = /<[a-z][a-z0-9]*-icon\b[^>]*?\sname="([a-z0-9-]+)"|\sicon="([a-z0-9-]+)"/g;

/** Templates of features: they compose the design system's shared components (FE-UI-05/06). */
const FEATURE_FOLDER = 'feature/';
const INLINE_SVG = /<svg\b/g;
/** Tailwind's own radii: the product's are rounded-control, -card and -badge (FE-TW-10). */
const OWN_RADIUS = /(?<![\w-])rounded-(?:xs|sm|md|lg|xl|2xl|3xl|4xl|full)(?![\w-])/g;
const GLOBAL_STYLES = 'src/styles.css';
/** The designer's mockups are drawn with the theme's classes: Tailwind builds them only from its sources. */
const MOCKUP_SOURCE = /^@source\s+['"]\.\.\/public\/mockups\/\*\.html['"];/m;

/** styles.css without the @source of the mockups (FE-TW-01). */
function findMissingMockupSource(projectRoot) {
  const file = join(projectRoot, GLOBAL_STYLES);
  if (!existsSync(file) || MOCKUP_SOURCE.test(readFileSync(file, 'utf8'))) return [];
  return [
    {
      file: GLOBAL_STYLES,
      line: 1,
      message:
        "@source '../public/mockups/*.html' is missing: the designer's mockups use the theme's classes, and Tailwind builds only the classes of its sources",
    },
  ];
}

export const CHECKS = {
  'FE-STRUCT-03': ctx =>
    ctx.ts
      .filter(f => /^(shared|core)\//.test(f))
      .flatMap(f =>
        readReachedImports(ctx, f).flatMap(entry =>
          findCrossing(
            f,
            entry,
            path => path.startsWith('feature/'),
            target => `shared/core imports feature code: ${target}; move what both need to shared/`
          )
        )
      ),

  'FE-STRUCT-04': ctx =>
    ctx.ts
      .filter(f => featureOf(f))
      .flatMap(f =>
        readReachedImports(ctx, f).flatMap(entry =>
          findCrossing(
            f,
            entry,
            path => featureOf(path) && featureOf(path) !== featureOf(f),
            target => `feature imports another feature: ${target}; move what both need to shared/`
          )
        )
      ),

  'FE-STRUCT-09': ctx =>
    findImportCycles(ctx.readGraph()).map(cycle => ({
      file: ctx.toAppPath(cycle[0].file),
      line: cycle[0].entry.line,
      message: `import cycle: ${describeCycle(cycle, ctx.toAppPath)}; move what they share into a file both import`,
    })),

  'FE-STRUCT-06': ctx =>
    ctx.files
      .filter(f => !isSpec(f) && !/(^|\/)testing\//.test(f))
      // fe-contract-mocks prescribes this one interceptor; it imports mocks and holds none (run-6).
      .filter(f => f !== MOCK_INTERCEPTOR)
      .filter(f =>
        /(^|[/.-])(mocks?|mock-?data|mo-?data|fake|dummy)([/.-]|$)/i.test(
          f.replace(/([a-z])([A-Z])/g, '$1-$2')
        )
      )
      .map(f => ({ file: f, line: 1, message: 'mock/demo data outside specs and testing/' })),

  'FE-STRUCT-07': ctx =>
    ctx.files
      .filter(f => f.startsWith('shared/api/generated/'))
      .filter(
        f =>
          !/auto-generated by openapi-typescript|generated by the Factory/i.test(
            ctx.read(f).slice(0, 400)
          )
      )
      .map(f => ({ file: f, line: 1, message: 'hand-written file in shared/api/generated/' })),

  'FE-STRUCT-11': ctx =>
    ctx.ts
      .filter(f => !isSpec(f) && !/\.config\.ts$/.test(f))
      .flatMap(f => {
        const text = ctx.read(f);
        return [...text.matchAll(SETTING_CONSTANT)].map(found => ({
          file: f,
          line: lineOf(text, found.index),
          message: `${found[1]} is a setting; move it to a *.config.ts (the feature's, or shared/config/) and import it from there`,
        }));
      }),

  'FE-NAME-01': ctx =>
    ctx.files.flatMap(f => {
      const findings = [];
      if (/\.component\.(ts|html|css|spec\.ts)$/.test(f))
        findings.push({ file: f, line: 1, message: 'file uses the .component suffix' });
      const parts = f.split('/');
      const name = parts
        .pop()
        .replace(/(\.spec)?\.(ts|html|css)$/, '')
        .replace(
          /\.(model|enum|constants|endpoints|interceptor|guard|validator|directive|routes|config|util|prod)$/,
          ''
        );
      const segments = [...parts, name];
      const bad = segments.find(s => !KEBAB_SEGMENT.test(s));
      if (bad) findings.push({ file: f, line: 1, message: `"${bad}" is not kebab-case` });
      return findings;
    }),

  'FE-NAME-02': ctx =>
    ctx.ts.flatMap(f => {
      const text = ctx.read(f);
      return [...text.matchAll(/export\s+class\s+(\w+Component)\b/g)].map(m => ({
        file: f,
        line: lineOf(text, m.index),
        message: `class ${m[1]} has the Component suffix`,
      }));
    }),

  'FE-NAME-04': ctx =>
    ctx.ts
      .filter(f => !isSpec(f))
      .flatMap(f => {
        const text = ctx.read(f);
        const m = /@(?:Service|Injectable)\([^)]*\)\s*export\s+class\s+(\w+)/.exec(text);
        if (!m) return [];
        const cls = m[1];
        const file = basename(f, '.ts');
        const folder = basename(dirname(f));
        const expected =
          file
            .replace(/-service$/, '')
            .split('-')
            .map(p => p[0].toUpperCase() + p.slice(1))
            .join('') + 'Service';
        const problems = [];
        if (!file.endsWith('-service') || folder !== file)
          problems.push(`service file must be <name>-service/<name>-service.ts`);
        else if (cls !== expected) problems.push(`class must be ${expected}`);
        return problems.map(message => ({ file: f, line: lineOf(text, m.index), message }));
      }),

  'FE-NAME-05': ctx =>
    ctx.ts
      .filter(f => !isSpec(f))
      .filter(
        f =>
          /\/(enums?|interfaces|types)\.ts$/.test(`/${f}`) ||
          (/(^|\/)models\//.test(f) && !/\.(model|enum|constants|endpoints)\.ts$/.test(f))
      )
      .map(f => ({
        file: f,
        line: 1,
        message:
          'model files are <name>.model.ts, <name>.enum.ts, <name>.constants.ts or <name>.endpoints.ts',
      })),

  'FE-NAME-08': ctx =>
    ctx.ts.flatMap(f => {
      const text = ctx.read(f);
      const m = RESERVED_CLASS.exec(text);
      return m
        ? [
            {
              file: f,
              line: lineOf(text, m.index),
              message: `class ${m[1]} shadows an Angular API name`,
            },
          ]
        : [];
    }),

  'FE-NAME-09': ctx =>
    ctx.ts
      .filter(f => isUtil(f) && !isSpec(f))
      .flatMap(f => {
        const name = toCamelCase(basename(f, '.util.ts'));
        const text = ctx.read(f);
        return new RegExp(`export\\s+(?:function|const)\\s+${name}\\b`).test(text)
          ? []
          : [{ file: f, line: 1, message: `${basename(f)} must export a function named ${name}` }];
      }),

  'FE-STRUCT-10': ctx => [
    ...ctx.ts
      .filter(
        f =>
          /(^|\/)helpers\//.test(f) || (/(^|\/)utils\//.test(f) && !/\.util(\.spec)?\.ts$/.test(f))
      )
      .map(f => ({
        file: f,
        line: 1,
        message:
          'a pure function lives in feature/<name>/utils/<name>.util.ts for one feature, or shared/utils/<name>.util.ts for two or more features (one per file)',
      })),
    // One exported function per util file (run-8: to-iso-date.util.ts of a template exported three).
    ...ctx.ts
      .filter(f => /\.util\.ts$/.test(f))
      .flatMap(f => {
        const exported = [...ctx.read(f).matchAll(EXPORTED_FUNCTION)].map(
          match => match[1] ?? match[2]
        );
        return exported.length > 1
          ? [
              {
                file: f,
                line: 1,
                message: `${exported.join(', ')} in one util file; one exported function per file, named after it (FE-STRUCT-10)`,
              },
            ]
          : [];
      }),
  ],

  'FE-COMP-10': ctx =>
    ctx.ts
      .filter(f => !isSpec(f))
      .flatMap(f => {
        const text = withoutComments(ctx.read(f));
        if (!/@Component\(/.test(text)) return [];
        return findComponentLogic(text).map(method => ({
          file: f,
          line: lineOf(text, method.index),
          message: `${method.name}() computes (a loop, a pipeline over data or many branches); a component shows and delegates: move it to a service or a feature utils/*.util.ts; use shared/utils only for two or more feature consumers`,
        }));
      }),

  'FE-COMP-02': ctx =>
    ctx.ts.flatMap(f => {
      const text = ctx.read(f);
      const found = /changeDetection\s*:/.exec(text);
      return found
        ? [
            {
              file: f,
              line: lineOf(text, found.index),
              message:
                'OnPush is the Angular 22 default and the only strategy here; remove changeDetection',
            },
          ]
        : [];
    }),

  'FE-COMP-03': ctx =>
    ctx.ts.flatMap(f => {
      const text = ctx.read(f);
      return [...text.matchAll(/@(Input|Output)\(|\bnew EventEmitter\b/g)].map(m => ({
        file: f,
        line: lineOf(text, m.index),
        message: 'use input()/output()/model() instead of decorators and EventEmitter',
      }));
    }),

  'FE-COMP-07': ctx =>
    ctx.ts.flatMap(f => {
      const text = ctx.read(f);
      const m = /styleUrls\s*:/.exec(text);
      return m
        ? [{ file: f, line: lineOf(text, m.index), message: 'use at most one styleUrl (or none)' }]
        : [];
    }),

  'FE-COMP-08': ctx => {
    const findings = [];
    for (const f of ctx.ts.filter(f => !isSpec(f) && /@Component\(/.test(ctx.read(f)))) {
      const lines = ctx
        .read(f)
        .split('\n')
        .filter(l => !/^\s*import\s/.test(l) && !/^\s*(\}|.*from ').*;$/.test(l)).length;
      if (lines > ctx.gates.maxComponentLines)
        findings.push({
          file: f,
          line: 1,
          message: `component has ${lines} lines (max ${ctx.gates.maxComponentLines}); split it`,
        });
    }
    for (const f of ctx.files.filter(f => f.endsWith('.html'))) {
      const lines = ctx.read(f).split('\n').length;
      if (lines > ctx.gates.maxTemplateLines)
        findings.push({
          file: f,
          line: 1,
          message: `template has ${lines} lines (max ${ctx.gates.maxTemplateLines}); extract components`,
        });
    }
    return findings;
  },

  'FE-SPLIT-02': ctx =>
    ctx.ts
      .filter(f => !isSpec(f) && (/\/components\//.test(`/${f}`) || f.startsWith('shared/ui/')))
      .flatMap(f => {
        const text = ctx.read(f);
        return [...text.matchAll(/\binject\(\s*(\w+)/g)]
          .filter(
            m =>
              ['HttpClient', 'Router', 'ActivatedRoute'].includes(m[1]) ||
              (/Service$/.test(m[1]) &&
                !UI_ONLY_SERVICES.has(m[1]) &&
                backedService(ctx, f, text, m[1]))
          )
          .map(m => ({
            file: f,
            line: lineOf(text, m.index),
            message: `presentational component injects ${m[1]}; move data and navigation to the page`,
          }));
      }),

  'FE-STATE-03': ctx =>
    ctx.ts
      .filter(f => !isSpec(f))
      .flatMap(f => {
        const text = ctx.read(f);
        const findings = [];
        const interval = /\bsetInterval\(/.exec(text);
        if (interval && !/\bclearInterval\(/.test(text))
          findings.push({
            file: f,
            line: lineOf(text, interval.index),
            message: 'setInterval without clearInterval',
          });
        const listener = /\.addEventListener\(/.exec(text);
        if (listener && !/\.removeEventListener\(/.test(text))
          findings.push({
            file: f,
            line: lineOf(text, listener.index),
            message: 'addEventListener without removeEventListener',
          });
        return findings;
      }),

  'FE-DATA-01': ctx =>
    ctx.ts
      .filter(f => !isSpec(f))
      .flatMap(f => {
        const text = ctx.read(f);
        return [...text.matchAll(/['"`]https?:\/\/[^'"`]+['"`]/g)].map(m => ({
          file: f,
          line: lineOf(text, m.index),
          message: `hard-coded URL ${m[0]}; use environment.apiBaseUrl`,
        }));
      }),

  // An API path built inline next to the base URL (run-3, T-01: `${environment.apiBaseUrl}/auth/sign-out`).
  'FE-DATA-02': ctx =>
    ctx.ts
      .filter(f => !isSpec(f) && !/\.(endpoints|constants|enum)\.ts$/.test(f))
      .flatMap(f => {
        const text = ctx.read(f);
        return [
          ...text.matchAll(/\$\{[^}]*\b(?:apiBaseUrl|baseUrl)\}\/[A-Za-z]/g),
          ...text.matchAll(/\b(?:apiBaseUrl|baseUrl)\s*\+\s*['"`]\/[A-Za-z]/g),
        ].map(m => ({
          file: f,
          line: lineOf(text, m.index),
          message: `endpoint path built inline (${m[0]}…); add it to the area's <Area>Endpoint enum and build the URL from it`,
        }));
      }),

  'FE-DATA-04': ctx =>
    ctx.ts
      .filter(f => !isSpec(f) && !f.startsWith('core/http/'))
      .flatMap(f => {
        // Code only: a comment or a string that mentions the header is not setting it.
        const text = withoutComments(ctx.read(f));
        const m = /(?:\bheaders?\b[^;]{0,80}|\bset\(\s*|\{\s*)['"]?Authorization['"]?\s*[:,]/.exec(
          text
        );
        return m
          ? [
              {
                file: f,
                line: lineOf(text, m.index),
                message: 'auth header set outside core/http interceptors',
              },
            ]
          : [];
      }),

  'FE-TW-01': ctx => [
    ...walk(join(ctx.projectRoot, 'src'))
      .map(f => toPosix(relative(ctx.projectRoot, f)))
      .filter(f => /\.(scss|sass|less)$/.test(f))
      .map(f => ({
        file: f,
        line: 1,
        message: 'no SCSS/Sass/Less; styles.css with Tailwind is the only global stylesheet',
      })),
    ...findMissingMockupSource(ctx.projectRoot),
  ],

  'FE-TW-10': ctx =>
    templatesOf(ctx).flatMap(({ file, text, offset }) =>
      classAttributes(text).flatMap(attribute =>
        [...attribute.value.matchAll(OWN_RADIUS)].map(match => ({
          file,
          line: attribute.line + offset,
          message: `${match[0]}: corners come from the product's variables — rounded-control, rounded-card or rounded-badge`,
        }))
      )
    ),

  'FE-PRIME-07': ctx =>
    templatesOf(ctx).flatMap(({ file, text, offset }) =>
      [...text.matchAll(OPENING_TAG)]
        .filter(([tag]) => PRIME_BUTTON.test(tag))
        .flatMap(match => {
          const classes = STATIC_CLASS.exec(match[0])?.[1] ?? '';
          return classes
            .split(/\s+/)
            .filter(name => BUTTON_RESTYLE.test(name))
            .map(name => ({
              file,
              line: offset + lineOf(text, match.index),
              message: `${name} restyles a button; its look is its variant ([outlined], severity="danger", [text]) and the preset (DEF-DS-01)`,
            }));
        })
    ),

  'FE-CQ-19': ctx => findRepeatedVariables({ files: ctx.ts, read: ctx.read }),

  'FE-CQ-20': ctx =>
    ctx.ts
      .filter(
        file =>
          !isSpec(file) && !/(^|\/)rule-id\.enum\.ts$/.test(file) && !/\/generated\//.test(file)
      )
      .flatMap(file => {
        const text = ctx.read(file);
        return [
          ...[...text.matchAll(/(['"`])[A-Z]{2,5}-[A-Z]{2,6}-\d{3}\1/g)].map(match => ({
            file,
            line: lineOf(text, match.index),
            message: `${match[0]}: name the rule through the generated RuleId (core/config/rule-id.enum.ts) (FE-CQ-20)`,
          })),
          ...[...text.matchAll(/=\s*environment\.apiBaseUrl\b/g)]
            .filter(() => /-service\.ts$/.test(file))
            .map(match => ({
              file,
              line: lineOf(text, match.index),
              message:
                'a service holds environment.apiBaseUrl; ask for the path, the interceptor adds the base URL (FE-DATA-04, FE-CQ-20)',
            })),
        ];
      }),

  'FE-UI-06': ctx =>
    templatesOf(ctx)
      .filter(({ file }) => file.startsWith(FEATURE_FOLDER))
      .flatMap(({ file, text, offset }) =>
        [...text.matchAll(INLINE_SVG)].map(match => ({
          file,
          line: offset + lineOf(text, match.index),
          message:
            "an inline <svg> in a feature; draw the icon with the icon component of the design system, as the mockup's <ht-icon>",
        }))
      ),

  'FE-UI-07': ctx =>
    templatesOf(ctx).flatMap(({ file, text, offset }) =>
      [...text.matchAll(NAMED_ICON)]
        .filter(
          match => !existsSync(join(ctx.projectRoot, ICONS_FOLDER, `${match[1] ?? match[2]}.svg`))
        )
        .map(match => ({
          file,
          line: offset + lineOf(text, match.index),
          message: `the icon '${match[1] ?? match[2]}' has no file ${ICONS_FOLDER}/${match[1] ?? match[2]}.svg, so it draws nothing: icons come only from the brand's folder — a missing one is a handback to the designer`,
        }))
    ),

  'FE-TW-03': ctx =>
    templatesOf(ctx).flatMap(({ file, text, offset }) =>
      classAttributes(text)
        .filter(a => RAW_COLOR_RE.test(` ${a.value}`))
        .map(a => ({
          file,
          line: a.line + offset,
          message: `raw palette colour in "${a.value.trim()}"; use semantic tokens`,
        }))
    ),

  'FE-TW-07': ctx => [
    ...templatesOf(ctx).flatMap(({ file, text, offset }) =>
      classAttributes(text)
        .filter(a => listOwnArbitraryClasses(a.value, ctx).length)
        .map(a => ({
          file,
          line: a.line + offset,
          message: `arbitrary value in "${a.value.trim()}"; add a token`,
        }))
    ),
    ...ctx.files
      .filter(f => f.endsWith('.css'))
      .flatMap(f => {
        const text = ctx.read(f);
        const m = /@apply\b/.exec(text);
        return m
          ? [
              {
                file: f,
                line: lineOf(text, m.index),
                message: '@apply is not used; compose utilities or extract a component',
              },
            ]
          : [];
      }),
  ],

  'FE-TW-08': ctx =>
    templatesOf(ctx).flatMap(({ file, text, offset }) =>
      classAttributes(text)
        .filter(a => a.value.trim().split(/\s+/).length > 12)
        .map(a => ({
          file,
          line: a.line + offset,
          message: 'more than 12 utilities on one element; extract a component',
        }))
    ),

  'FE-TW-09': ctx =>
    templatesOf(ctx).flatMap(({ file, text, offset }) =>
      findCompetingColours(text).map(found => ({
        file,
        line: lineOf(text, found.index) + offset,
        message: found.message,
      }))
    ),

  'FE-FORM-04': ctx =>
    templatesOf(ctx).flatMap(({ file, text, offset }) => {
      const m = /\[\(ngModel\)\]|\bngModel\b|\bformControlName\b|\[formGroup\]/.exec(text);
      return m
        ? [
            {
              file,
              line: lineOf(text, m.index) + offset,
              message: `${m[0]}: use Signal Forms [formField]`,
            },
          ]
        : [];
    }),

  'FE-ROUTE-01': ctx =>
    ctx.ts
      .filter(f => /(^|\/)(app|[\w-]+)\.routes\.ts$/.test(f))
      .flatMap(f => {
        const text = ctx.read(f);
        return [...text.matchAll(/\bcomponent:\s*\w+/g)].map(m => ({
          file: f,
          line: lineOf(text, m.index),
          message: 'eager route component; use loadComponent',
        }));
      }),

  // Navigation to a literal or built path (run-3, T-01; run-4, case 11); ['/', AppRoute.X] is the allowed form.
  'FE-ROUTE-02': ctx =>
    ctx.ts
      .filter(f => !isSpec(f))
      .flatMap(f => {
        const text = ctx.read(f);
        const inArray = [
          ...text.matchAll(/\b(?:navigate|createUrlTree)\(\s*\[\s*'(\/[^']*)'\s*([\],])/g),
        ].filter(m => m[1] !== '/');
        const byUrl = [...text.matchAll(/\b(?:navigateByUrl|parseUrl)\(\s*['"`]\//g)];
        const redirect = [...text.matchAll(/\bredirectTo:\s*['"`][^'"`]+['"`]/g)];
        // A path built from the enum is still a string: `/${AppRoute.X}`, '/' + AppRoute.X (case 11).
        const built = [...text.matchAll(ROUTE_BUILT_AS_STRING)];
        const builds = ROUTE_BUILDER_HOME.test(f) ? [] : built;
        return removeSameLine(text, [...inArray, ...byUrl, ...redirect, ...builds]).map(m => ({
          file: f,
          line: lineOf(text, m.index),
          message: `a literal or built path (${m[0].trim()}); navigate with a command array ['/', AppRoute.X], and where a URL string is needed use buildRouteUrl(AppRoute.X) of core/routing`,
        }));
      })
      .concat(
        // Templates too (run-3): routerLink="/x" or [routerLink]="'/' + routes.x"; the form is ['/', AppRoute.X].
        templatesOf(ctx).flatMap(({ file, text, offset }) =>
          [
            ...text.matchAll(/\brouterLink\s*=\s*"(?!\s*\[)[^"]*"/g),
            ...text.matchAll(/\[routerLink\]\s*=\s*"[^"]*(?:'[^']*'|\+)[^"]*"/g),
          ]
            .filter(m => !/^\[routerLink\]\s*=\s*"\s*\[/.test(m[0]))
            .map(m => ({
              file,
              line: offset + lineOf(text, m.index),
              message: `routerLink with a literal or built path (${m[0]}); use a command array ['/', AppRoute.X]`,
            }))
        )
      )
      .concat(findEmptyHomeCommands(ctx)),

  'FE-CQ-01': ctx =>
    ctx.ts
      .filter(f => !isSpec(f))
      .flatMap(f => {
        const text = ctx.read(f);
        return [
          ...identifierSets(text).map(found => ({
            file: f,
            line: lineOf(text, found.index),
            message: `${found.name} is a closed set of identifiers written as an object \`as const\`; make it a string enum (FE-CQ-01)`,
          })),
          ...literalUnions(text).map(found => ({
            file: f,
            line: lineOf(text, found.index),
            message: `${found.name} is a closed set of identifiers written as a union; make it a string enum and use its members (FE-CQ-01)`,
          })),
        ];
      }),

  'FE-CQ-02': ctx =>
    ctx.ts
      .filter(f => !isSpec(f))
      .flatMap(f => {
        const text = ctx.read(f);
        return mappingSwitches(text).map(o => ({
          file: f,
          line: lineOf(text, o.index),
          message:
            'a switch whose cases only return values is a mapping; use a constant Record<Enum, T> in *.constants.ts (FE-CQ-02)',
        }));
      }),

  // A routed page's template or component: the only place a page guard may stand.
  'FE-CQ-03': ctx =>
    templatesOf(ctx).flatMap(({ file, text, offset }) =>
      nestedIfs(text, { pageGuard: /-page\.(html|ts)$/.test(file) }).map(o => ({
        file,
        line: offset + lineOf(text, o.index),
        message:
          '@if inside @if; read one computed view model with one @if, use @else if / @else or a child component (FE-CQ-03)',
      }))
    ),

  // FE-CQ-12 in templates, which ESLint's no-magic-numbers does not read (run-8: openSteps() > 3).
  'FE-CQ-12': ctx =>
    templatesOf(ctx)
      .filter(({ file }) => !isSpec(file))
      .flatMap(({ file, text, offset }) =>
        [...text.matchAll(TEMPLATE_EXPRESSION)].flatMap(expression =>
          [...(expression[1] ?? expression[2] ?? expression[3] ?? '').matchAll(MAGIC_NUMBER)].map(
            number => ({
              file,
              line: offset + lineOf(text, expression.index),
              message: `the number ${number[1]} in a template; name it (an enum member, a constant of the component or PRODUCT_CONFIG) (FE-CQ-12)`,
            })
          )
        )
      ),

  'FE-CQ-08': ctx =>
    ctx.ts.filter(isSpec).flatMap(f =>
      skippedTests(ctx.read(f)).map(m => ({
        file: f,
        line: m.line,
        message: `skipped or focused test (${m.call}); a skipped test verifies nothing (FE-CQ-08)`,
      }))
    ),

  'FE-CQ-09': ctx =>
    templatesOf(ctx).flatMap(({ file, text, offset }) =>
      shortTemplateNames(text).map(found => ({
        file,
        line: offset + lineOf(text, found.index),
        message: `one-letter name "${found.name}" in the template; name it after what it holds (@let card = card()) (FE-CQ-09)`,
      }))
    ),

  'FE-CQ-10': ctx =>
    ctx.ts
      .filter(file => (isUtil(file) || /(^|\/)helpers\//.test(file)) && !isSpec(file))
      .flatMap(file => {
        const text = ctx.read(file);
        return impurities(text).map(found => ({
          file,
          line: lineOf(text, found.index),
          message: `a util ${found.what}; utils are pure: pass it in as an argument (FE-CQ-10)`,
        }));
      }),

  'FE-CQ-11': ctx =>
    ctx.ts.flatMap(file => {
      const text = ctx.read(file);
      return nounNamedFunctions(text, { roleSuffixes: ANGULAR_ROLE_SUFFIXES }).map(found => ({
        file,
        line: lineOf(text, found.index),
        message: `function "${found.name}" does not start with a verb; name what it does (findReviewer, buildCard, isReady) (FE-CQ-11)`,
      }));
    }),

  'FE-CQ-15': ctx => {
    // Entry points outside the app folder (src/main.ts, environments) use app exports too.
    const outside = walk(join(ctx.projectRoot, 'src'))
      .map(ctx.toAppPath)
      .filter(file => file.startsWith('../') && file.endsWith('.ts'));
    return unusedExports({
      // A file the Factory generates for every product (PRODUCT_CONFIG, RuleId) waits for its users.
      checked: ctx.ts.filter(file => !isSpec(file) && !ctx.read(file).startsWith(GENERATED_HEADER)),
      users: [...ctx.files, ...outside],
      read: ctx.read,
    }).map(found => ({
      file: found.file,
      line: found.line,
      message: describeExportProblem(found, 'FE-CQ-15'),
    }));
  },

  'FE-DATA-06': ctx =>
    ctx.ts.filter(isFeatureService).flatMap(file => {
      const text = ctx.read(file);
      return [...text.matchAll(SERVICE_SIDE_EFFECT)].map(match => ({
        file,
        line: lineOf(text, match.index),
        message: `a service ${match[0].startsWith('.') ? 'subscribes' : `takes ${match[0]}`}; return a typed Observable or a resource and let the page subscribe, navigate and show the toast (FE-DATA-06)`,
      }));
    }),

  'FE-PRIME-06': ctx =>
    ctx.ts
      .filter(file => !isSpec(file) && !mayImportPrimeMessages(file))
      .flatMap(file => {
        const text = ctx.read(file);
        return [...text.matchAll(PRIME_MESSAGE_IMPORT)].map(match => ({
          file,
          line: lineOf(text, match.index),
          message:
            'MessageService / ConfirmationService imported from primeng/api; inject the ToastService or ConfirmService of shared/services (FE-PRIME-06)',
        }));
      }),

  'FE-CQ-18': ctx => {
    if (hasThemeSwitch(ctx)) return [];
    const styles = ctx.files
      .filter(file => file.endsWith('.css'))
      .map(file => ({ file, text: ctx.read(file), offset: 0, pattern: DARK_SELECTOR }));
    const templates = templatesOf(ctx).map(template => ({ ...template, pattern: DARK_VARIANT }));
    return [...templates, ...styles].flatMap(({ file, text, offset, pattern }) =>
      [...text.matchAll(pattern)].map(match => ({
        file,
        line: offset + lineOf(text, match.index),
        message:
          'dark mode without a theme switch: the product has no such mode; remove it (FE-CQ-18)',
      }))
    );
  },

  'FE-CQ-16': ctx =>
    findCopies({
      sources: [...ctx.ts.filter(file => !isSpec(file)), ...ctx.files.filter(isTemplateFile)].map(
        file => ({ file, kind: isTemplateFile(file) ? SourceKind.Template : SourceKind.Script })
      ),
      read: ctx.read,
    }).map(found => ({
      file: found.file,
      line: found.lines.from,
      message: describeCopy(found, { rule: 'FE-CQ-16', home: FE_SHARED_HOME }),
    })),

  'FE-CQ-17': ctx =>
    findRepeatedDefinitions({
      checked: ctx.ts.filter(file => !isSpec(file)),
      known: ctx.files.filter(file => GENERATED.test(file) && file.endsWith('.ts')),
      read: ctx.read,
    }).map(found => ({
      file: found.file,
      line: found.line,
      message: describeRepeat(found, { rule: 'FE-CQ-17', home: FE_SHARED_HOME }),
    })),

  'FE-CQ-13': ctx =>
    ctx.ts
      .filter(file => !isSpec(file))
      .flatMap(file => {
        const text = ctx.read(file);
        return publicState(text).map(found => ({
          file,
          line: lineOf(text, found.index),
          message: `${found.name} is ${found.kind === 'signal' ? 'a writable signal anyone may set' : 'a public field anyone may change'}; make it private or protected and readonly, or expose \`.asReadonly()\` or a computed (FE-CQ-13)`,
        }));
      }),

  'FE-PERF-01': ctx =>
    ctx.files
      .filter(f => f.endsWith('.html'))
      .flatMap(f => {
        const component = readComponentOf(ctx, f);
        if (component === null) return [];
        const html = ctx.read(f);
        return findTemplateCalls(html, listComponentMethods(component)).map(call => ({
          file: f,
          line: lineOf(html, call.index),
          message: `${call.name}(…) runs on every change detection; make it a computed (or a pure pipe) and read it as a signal`,
        }));
      }),

  'FE-PERF-05': ctx =>
    templatesOf(ctx).flatMap(({ file, text, offset }) =>
      unguardedImages(text).map(found => ({
        file,
        line: offset + lineOf(text, found.index),
        message: `an image that may be missing ${found.guarded ? '' : 'is not inside @if on its source'}${found.guarded || found.hides ? '' : ' and '}${found.hides ? '' : 'does not hide itself on (error)'}; a missing logo must leave no empty frame (FE-PERF-05)`,
      }))
    ),

  // DEF-PRC-01: the currency is the owner's setting; a symbol or word written in the code fixes one.
  'FE-TEXT-06': ctx => [
    ...templatesOf(ctx).flatMap(({ file, text, offset }) =>
      findCurrencyWords(text).map(index => ({
        file,
        line: offset + lineOf(text, index),
        message: CURRENCY_MESSAGE,
      }))
    ),
    ...ctx.files
      .filter(f => /\.constants\.ts$/.test(f))
      .flatMap(f =>
        findCurrencyWords(ctx.read(f)).map(index => ({
          file: f,
          line: lineOf(ctx.read(f), index),
          message: CURRENCY_MESSAGE,
        }))
      ),
  ],

  'FE-ROUTE-04': ctx => commentedCode(ctx, /\.routes\.ts$/),

  'FE-CODE-03': ctx => [
    ...commentedCode(ctx, /\.ts$/, f => !/\.routes\.ts$/.test(f)),
    ...ctx.files.flatMap(f => {
      const text = ctx.read(f);
      return [...text.matchAll(/\b(TODO|FIXME)\b(?!\s*\(?[A-Z]+-\d+)/g)].map(m => ({
        file: f,
        line: lineOf(text, m.index),
        message: `${m[1]} without a task id (e.g. TODO(F-12))`,
      }));
    }),
  ],

  'FE-AUTH-01': ctx =>
    [
      ...ctx.ts
        .filter(f => !isSpec(f) && !f.endsWith('.enum.ts'))
        .map(f => ({ file: f, text: ctx.read(f), offset: 0 })),
      ...templatesOf(ctx),
    ].flatMap(({ file, text, offset }) =>
      [
        ...text.matchAll(
          /(?:[!=]==?\s*'[A-Z][A-Z_]{2,}'|'[A-Z][A-Z_]{2,}'\s*[!=]==?|\bcase\s+'[A-Z][A-Z_]{2,}'\s*:)/g
        ),
      ].map(m => ({
        file,
        line: lineOf(text, m.index) + offset,
        message: `string literal comparison ${m[0].trim()}; compare against the enum`,
      }))
    ),

  'FE-AUTH-02': ctx =>
    ctx.ts.flatMap(f => {
      const text = ctx.read(f);
      const m = /implements\s+[\w\s,]*\b(CanActivate|CanActivateChild|CanLoad|CanMatch)\b/.exec(
        text
      );
      return m
        ? [
            {
              file: f,
              line: lineOf(text, m.index),
              message: `class guard (${m[1]}); use the functional roleGuard/authGuard`,
            },
          ]
        : [];
    }),

  'FE-PRIME-02': ctx =>
    ctx.files
      .filter(f => f.endsWith('.css') || f.endsWith('.ts'))
      .flatMap(f => {
        const text = ctx.read(f);
        return [...text.matchAll(/!important|::ng-deep|(?:^|[\s,}])\.p-[a-z][\w-]*\s*[{,]/gm)].map(
          m => ({
            file: f,
            line: lineOf(text, m.index),
            message: `${m[0].trim()}: customise PrimeNG through the preset or pt`,
          })
        );
      }),

  'FE-TEST-01': ctx => {
    const findings = [];
    const angularJson = join(ctx.projectRoot, 'angular.json');
    if (existsSync(angularJson)) {
      const builders = [
        ...readFileSync(angularJson, 'utf8').matchAll(/"test":\s*\{\s*"builder":\s*"([^"]+)"/g),
      ].map(m => m[1]);
      for (const b of builders)
        if (b !== '@angular/build:unit-test')
          findings.push({
            file: 'angular.json',
            line: 1,
            message: `test builder ${b}; use @angular/build:unit-test (Vitest)`,
          });
    }
    for (const f of ctx.ts.filter(isSpec)) {
      const text = ctx.read(f);
      const m = /provideZoneChangeDetection\(|from 'zone\.js/.exec(text);
      if (m)
        findings.push({
          file: f,
          line: lineOf(text, m.index),
          message: 'specs run zoneless like the app',
        });
    }
    return findings;
  },

  'FE-TEST-02': ctx =>
    ctx.ts
      .filter(f => !isSpec(f) && !NO_SPEC_NEEDED.some(re => re.test(f)))
      .filter(f => !ctx.files.includes(f.replace(/\.ts$/, '.spec.ts')))
      .map(f => ({ file: f, line: 1, message: 'missing sibling .spec.ts' })),

  'FE-TEST-06': ctx =>
    ctx.ts
      .filter(isSpec)
      .filter(f => ctx.read(f).split('\n').length > ctx.gates.maxSpecLines)
      .map(f => ({
        file: f,
        line: 1,
        message: `spec over ${ctx.gates.maxSpecLines} lines; move fixtures to testing/ builders`,
      })),

  'FE-CODE-01': ctx => {
    const file = join(ctx.projectRoot, 'tsconfig.json');
    if (!existsSync(file))
      return [{ file: 'tsconfig.json', line: 1, message: 'missing tsconfig.json' }];
    const text = readFileSync(file, 'utf8');
    const required = [
      'strict',
      'noImplicitOverride',
      'noPropertyAccessFromIndexSignature',
      'noImplicitReturns',
      'noFallthroughCasesInSwitch',
      'strictTemplates',
      'strictInjectionParameters',
      'strictInputAccessModifiers',
    ];
    return required
      .filter(flag => !new RegExp(`"${flag}"\\s*:\\s*true`).test(text))
      .map(flag => ({ file: 'tsconfig.json', line: 1, message: `"${flag}": true is required` }));
  },

  'FE-CODE-05': ctx =>
    ctx.files.flatMap(f => {
      const text = ctx.read(f);
      return [...text.matchAll(/eslint-disable|prettier-ignore|@ts-ignore|@ts-nocheck/g)].map(
        m => ({
          file: f,
          line: lineOf(text, m.index),
          message: `${m[0]} in source; fix the code instead`,
        })
      );
    }),
};

function commentedCode(ctx, include, extra = () => true) {
  const codeLike =
    /^\s*\/\/\s*(?:import\s|export\s|const\s|let\s|return\b|if\s*\(|for\s*\(|\}|\{|[\w.$]+\(.*\);?\s*$|[\w.$]+\s*=\s*.+;\s*$|\{?\s*path:)/;
  return ctx.ts
    .filter(f => include.test(f) && extra(f))
    .flatMap(f =>
      ctx
        .read(f)
        .split('\n')
        .map((l, i) => ({ l, i }))
        .filter(({ l }) => codeLike.test(l))
        .map(({ i }) => ({ file: f, line: i + 1, message: 'commented-out code; delete it' }))
    );
}

/** Runs every check (or `only`) and returns findings sorted by file and line. */
export function runChecks({ appDir, projectRoot, only, stackRoot = STACK_ROOT }) {
  const absApp = resolve(appDir);
  const files = walk(absApp)
    .map(f => toPosix(relative(absApp, f)))
    .filter(f => ['.ts', '.html', '.css'].includes(extname(f)));
  const cache = new Map();
  const resolveModule = createModuleResolver({
    aliases: readProjectAliases(resolve(projectRoot), DEFAULT_ALIASES),
  });
  let graph = null;
  const ctx = {
    appDir: absApp,
    resolveModule,
    toAppPath: file => toPosix(relative(absApp, file)),
    readGraph: () => {
      graph ??= buildImportGraph({
        files: ctx.ts.map(file => join(absApp, file)),
        read: file => ctx.read(ctx.toAppPath(file)),
        resolveModule,
      });
      return graph;
    },
    projectRoot: resolve(projectRoot),
    files,
    // Generated code (OpenAPI types) follows its generator, not the conventions: only FE-STRUCT-07 looks at it.
    ts: files.filter(f => f.endsWith('.ts') && !GENERATED.test(f)),
    gates: readGates(stackRoot),
    read: f => {
      if (!cache.has(f)) cache.set(f, readFileSync(join(absApp, f), 'utf8'));
      return cache.get(f);
    },
  };
  const ids = only ?? Object.keys(CHECKS);
  return ids
    .flatMap(rule => CHECKS[rule](ctx).map(finding => ({ rule, ...finding })))
    .sort(
      (a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.rule.localeCompare(b.rule)
    );
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      project: { type: 'string', default: process.cwd() },
      json: { type: 'boolean', default: false },
      helpers: { type: 'boolean', default: false },
      only: { type: 'string', default: '' },
      pt: { type: 'string', default: '' },
    },
  });
  if (values.pt) {
    process.stdout.write(`${printPassThrough(resolve(values.project), values.pt)}\n`);
    process.exit(0);
  }
  if (values.helpers) {
    const appRoot = resolve(values.project, positionals[0] ?? 'src/app');
    process.stdout.write(`${listHelpers(appRoot, values.only)}\n`);
    process.exit(0);
  }
  const findings = runChecks({ appDir: positionals[0] ?? 'src/app', projectRoot: values.project });
  if (values.json) process.stdout.write(`${JSON.stringify(findings, null, 2)}\n`);
  else {
    for (const f of findings)
      process.stdout.write(`${f.rule}  ${f.file}:${f.line}  ${f.message}\n`);
    process.stdout.write(`\n${Object.keys(CHECKS).length} checks, ${findings.length} finding(s)\n`);
  }
  process.exit(findings.length ? 1 : 0);
}
