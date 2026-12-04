#!/usr/bin/env node
// Design system build: the components of the design system are built in the product, each on the
// base the designer named (run-11 R-30: one build task passed without ht-password-strength,
// ht-date-range-panel and six more, so each screen that needed one drew its own copy).
// A build task names its group of components (ht-…) in its text, which the Factory passes in
// FACTORY_TASK_TEXT: the check then judges that group; without it, every component a screen uses.
// Run from the frontend root: node design-system.mjs   (exit 1 on findings)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const MOCKUPS_FOLDER = 'public/mockups';
const COMPONENTS_FILE = 'components.html';
/** The prototype's entry page: a list of the screens, not a screen of the product. */
const INDEX_FILE = 'index.html';
const APP_FOLDER = 'src/app';
const TEMPLATE_TAG = /<template\b[^>]*\bdata-component="(ht-[a-z0-9-]+)"/g;
const TEMPLATE_OPENING = /<template\b[^>]*\bdata-component="ht-[a-z0-9-]+"[^>]*>/g;
const TEMPLATE_BASE = /\bdata-base="(p-[a-z-]+)"/;
const TASK_TAG = /\bht-[a-z0-9]+(?:-[a-z0-9]+)*\b/g;
const ICON_COMPONENT = 'ht-icon';
/** The icon component draws a file of the brand's folder by its name: <use href="/brand/icons/….svg#icon">. */
const DRAWS_FROM_FOLDER = /<use\b[^>]*href[^>]*\/brand\/icons\/[\s\S]*?#icon/;
/** An icon drawn one by one: a case per name, or a PrimeIcons component. */
const ICON_BY_ICON = /@case\s*\(|data-p-icon|@primeicons\/angular/;
const USED_TAG = /<(ht-[a-z0-9-]+)\b/g;
const SELECTOR = /\bselector:\s*'(ht-[a-z0-9-]+)'/g;
/**
 * Pieces of the layout shell that tpl-app-shell builds under core/layout with its own selectors
 * (app-header, app-footer, brand-logo) or as a theme utility (nav-link): drawn in the mockups as
 * ht-* so the prototype shows them, never shared components of their own.
 */
export const SHELL_TAGS = new Set(['ht-header', 'ht-footer', 'ht-logo', 'ht-nav-link']);

const matchAll = (text, pattern) => [...text.matchAll(pattern)].map(match => match[1]);

function listFiles(folder, extension) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder).flatMap(name => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return listFiles(path, extension);
    return path.endsWith(extension) ? [path] : [];
  });
}

/** The components of the design system the screens use, each with the screens that use it. */
function listUsedComponents(frontendRoot) {
  const folder = join(frontendRoot, MOCKUPS_FOLDER);
  const components = join(folder, COMPONENTS_FILE);
  if (!existsSync(components)) return new Map();
  const drawn = new Set(matchAll(readFileSync(components, 'utf8'), TEMPLATE_TAG));
  const used = new Map();
  const screens = readdirSync(folder).filter(
    name => name.endsWith('.html') && name !== COMPONENTS_FILE && name !== INDEX_FILE
  );
  for (const screen of screens.sort()) {
    for (const tag of new Set(matchAll(readFileSync(join(folder, screen), 'utf8'), USED_TAG))) {
      if (!drawn.has(tag) || SHELL_TAGS.has(tag)) continue;
      used.set(tag, [...(used.get(tag) ?? []), screen]);
    }
  }
  return used;
}

/** The components a build task names in its text: its group. */
export const readTaskComponents = text => new Set((text ?? '').match(TASK_TAG) ?? []);

const readComponentsPage = frontendRoot => {
  const path = join(frontendRoot, MOCKUPS_FOLDER, COMPONENTS_FILE);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
};

/** Each built component's selector and the file that declares it. */
function listBuilt(frontendRoot) {
  const built = new Map();
  for (const file of listFiles(join(frontendRoot, APP_FOLDER), '.ts'))
    for (const tag of matchAll(readFileSync(file, 'utf8'), SELECTOR)) built.set(tag, file);
  return built;
}

/**
 * The components the check judges: the task's group when it names one, each with why it is
 * needed; otherwise every component a screen uses.
 */
function listJudged(frontendRoot, group) {
  if (!group.size) return listUsedComponents(frontendRoot);
  const drawn = new Set(matchAll(readComponentsPage(frontendRoot), TEMPLATE_TAG));
  return new Map(
    [...group]
      .filter(tag => drawn.has(tag) && !SHELL_TAGS.has(tag))
      .map(tag => [tag, ['this task']])
  );
}

/** Every judged component that no Angular component of the product has as its selector. */
export function findMissingComponents(frontendRoot, group = new Set()) {
  const built = listBuilt(frontendRoot);
  return [...listJudged(frontendRoot, group)]
    .filter(([tag]) => !built.has(tag))
    .map(([tag, users]) => ({
      tag,
      message: `${tag} is drawn in ${COMPONENTS_FILE} and needed by ${users.join(', ')}, but no component has the selector '${tag}': build it in shared/ui/${tag.slice(3)}/ (fe-design-system)`,
    }));
}

/** The library component each template names as its base (data-base="p-select"). */
function listBases(frontendRoot) {
  const bases = new Map();
  for (const opening of readComponentsPage(frontendRoot).match(TEMPLATE_OPENING) ?? []) {
    const tag = /data-component="([^"]+)"/.exec(opening)?.[1];
    const base = TEMPLATE_BASE.exec(opening)?.[1];
    if (tag && base) bases.set(tag, base);
  }
  return bases;
}

/** The markup of a component: the templates next to its class, or its inline template. */
function readComponentMarkup(file) {
  const folder = dirname(file);
  const html = readdirSync(folder)
    .filter(name => name.endsWith('.html'))
    .map(name => readFileSync(join(folder, name), 'utf8'));
  return [readFileSync(file, 'utf8'), ...html].join('\n').toLowerCase();
}

/** Whether markup uses a PrimeNG component, as an element (<p-select>) or a directive (pButton). */
const usesBase = (markup, base) =>
  markup.includes(`<${base}`) || markup.includes(base.replace(/-/g, ''));

const SHARED_TAG = /<(ht-[a-z0-9-]+)/g;

/**
 * Whether a component is built on the library component: it uses it itself, or it is composed of a
 * shared component that is (a confirm dialog made of ht-dialog, which wraps p-dialog).
 */
function isBuiltOn({ tag, base, built }, seen = new Set()) {
  if (seen.has(tag) || !built.has(tag)) return false;
  seen.add(tag);
  const markup = readComponentMarkup(built.get(tag));
  if (usesBase(markup, base)) return true;
  const parts = [...markup.matchAll(SHARED_TAG)].map(match => match[1]);
  return parts.some(part => isBuiltOn({ tag: part, base, built }, seen));
}

/** Every built judged component that is not built on the library component its template names. */
export function findWrongBases(frontendRoot, group = new Set()) {
  const built = listBuilt(frontendRoot);
  const judged = listJudged(frontendRoot, group);
  return [...listBases(frontendRoot)]
    .filter(([tag]) => judged.has(tag) && built.has(tag))
    .filter(([tag, base]) => !isBuiltOn({ tag, base, built }))
    .map(([tag, base]) => ({
      tag,
      message: `${tag} is drawn on ${base} (data-base), but its component does not use ${base}: wrap that PrimeNG component, its classes through the preset or pt (DEF-DS-07)`,
    }));
}

const TEMPLATE_BLOCK =
  /<template\b([^>]*\bdata-component="(ht-[a-z0-9-]+)"[^>]*)>([\s\S]*?)<\/template>/g;
const NATIVE_BASE = /\bdata-base="native"/;
/** What a template only shows in the prototype: a slot's sample content, a note for the owner. */
const SLOT_SAMPLE = /(<slot\b[^>]*>)[\s\S]*?(<\/slot>)/g;
const SHOWCASE_ELEMENT = /<(\w[\w-]*)\b[^>]*\bdata-showcase\b[^>]*>[\s\S]*?<\/\1>/g;
const CLASS_ATTRIBUTE = /\bclass="([^"]*)"/g;
const SPEC_FILE = /\.spec\.ts$/;

/** The class names a native template draws its own elements with, per component. */
function listTemplateClasses(frontendRoot) {
  const classes = new Map();
  for (const [, opening, tag, body] of readComponentsPage(frontendRoot).matchAll(TEMPLATE_BLOCK)) {
    if (!NATIVE_BASE.test(opening)) continue;
    const drawn = `${opening}>${body}`.replace(SLOT_SAMPLE, '$1$2').replace(SHOWCASE_ELEMENT, '');
    const names = matchAll(drawn, CLASS_ATTRIBUTE).flatMap(value => value.split(/\s+/));
    classes.set(tag, new Set([...(classes.get(tag) ?? []), ...names.filter(Boolean)]));
  }
  return classes;
}

/** Every class name the app's own code writes, outside its specs. */
function listWrittenClasses(frontendRoot) {
  const folder = join(frontendRoot, APP_FOLDER);
  const files = [...listFiles(folder, '.ts'), ...listFiles(folder, '.html')].filter(
    file => !SPEC_FILE.test(file)
  );
  const words = files.flatMap(file => readFileSync(file, 'utf8').split(/[\s'"`]+/));
  return new Set(words);
}

/**
 * Classes of a native template that the product writes nowhere: a class the build dropped or
 * replaced (run-12: `min-h-64 flex-1` of the loader, `max-w-14` of a code cell, the row's
 * `has-[>span:only-child:empty]:hidden` written as `empty:hidden`). Judged for the components a
 * build task names: a class its component shares with another one is found in that one's code,
 * so only a class written nowhere is reported. A library-based template is not judged here: its
 * classes may reach the library through the preset.
 */
export function findDroppedClasses(frontendRoot, group = new Set()) {
  if (!group.size) return [];
  const built = listBuilt(frontendRoot);
  const written = listWrittenClasses(frontendRoot);
  return [...listTemplateClasses(frontendRoot)]
    .filter(([tag]) => group.has(tag) && built.has(tag) && !SHELL_TAGS.has(tag))
    .map(([tag, names]) => ({ tag, dropped: [...names].filter(name => !written.has(name)) }))
    .filter(({ dropped }) => dropped.length)
    .map(({ tag, dropped }) => ({
      tag,
      message: `${tag}: its template draws it with ${dropped.map(name => `'${name}'`).join(', ')}, which the product writes nowhere: a component carries its template's classes as they are (DEF-DS-07); a class the component cannot keep is a question to the designer`,
    }));
}

/**
 * The icon component draws every icon from the brand's folder by its name, so an icon the designer
 * exported is drawn without a line of code (run-11: a case per icon, and three icons the mockups
 * named had none). Judged when the task builds the icon component, or for the whole design system.
 */
export function findIconDrawingProblems(frontendRoot, group = new Set()) {
  if (group.size && !group.has(ICON_COMPONENT)) return [];
  const component = listBuilt(frontendRoot).get(ICON_COMPONENT);
  if (!component) return [];
  const markup = readComponentMarkup(component);
  return DRAWS_FROM_FOLDER.test(markup) && !ICON_BY_ICON.test(markup)
    ? []
    : [
        {
          tag: ICON_COMPONENT,
          message: `${ICON_COMPONENT} draws icons one by one: draw every icon by its name from the brand's folder, <svg><use [attr.href]="'/brand/icons/' + name() + '.svg#icon'" /></svg>`,
        },
      ];
}

const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;
if (isMain) {
  const root = process.cwd();
  const group = readTaskComponents(process.env.FACTORY_TASK_TEXT);
  const findings = [
    ...findMissingComponents(root, group),
    ...findWrongBases(root, group),
    ...findIconDrawingProblems(root, group),
    ...findDroppedClasses(root, group),
  ];
  for (const { message } of findings)
    console.log(`${relative(root, join(root, MOCKUPS_FOLDER, COMPONENTS_FILE))}: ${message}`);
  if (findings.length) process.exit(1);
  console.log(
    group.size
      ? `the task's ${group.size} component(s) are built on their bases`
      : 'every component of the design system the screens use is built on its base'
  );
}
