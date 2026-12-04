// designer, Design system and Screen design: a mockup is drawn only with the theme's classes and
// the design system's components (run-8: seven stylesheets of their own, the same SVG pasted dozens
// of times, a search form copied into every state — and the frontend redrew all of it). What the
// prototype shows is then what the frontend ports: <ht-x> of a mockup is the shared component ht-x.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentResult } from '../../runtime/provider.ts';
import { judgeProblems, type GateVerdict } from '../gates/verdict.ts';
import { COMPONENTS_FILE, listChangedMockups } from './mockup-gates.ts';

/** The prototype's runtime: the Factory's files, never an agent's. */
const RUNTIME_FOLDER = 'frontend/public/mockups/_factory/';
const OWN_STYLESHEET = /^frontend\/public\/mockups\/[^/]+\.css$/;
const THEME_STYLESHEET = '/styles.css';
const RUNTIME_SCRIPT = /<script\b[^>]*\bsrc\s*=\s*"\/mockups\/_factory\/mockup-runtime\.js"/i;
const STYLESHEET_LINK = /<link\b[^>]*\brel\s*=\s*"stylesheet"[^>]*>/gi;
const LINK_TARGET = /\bhref\s*=\s*"([^"]*)"/i;
const CLASS_ATTRIBUTE = /\bclass\s*=\s*"([^"]*)"/gi;
/** Tailwind's own palettes: a step of one (`text-neutral-700`) is no colour of the brand. */
const PALETTES =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
/**
 * A step of a palette as a utility, as the frontend's FE-TW-03 refuses it: the frontend ports the
 * mockup's classes as they are (DEF-DS-07), so a mockup may use only the brand's tokens (run-11:
 * eight `text-neutral-700` in the approved components.html, each one a waiver of the frontend).
 */
const PALETTE_STEP = new RegExp(
  `(?:^|\\s)(?:[a-z-]+:)*(?:text|bg|border|ring|outline|fill|stroke|from|via|to|divide|placeholder|decoration|shadow|accent|caret)-(?:${PALETTES})-\\d{2,3}\\b`
);
/** A colour written as a value: `bg-[#123]`, `text-[rgb(…)]`. */
const COLOUR_VALUE = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/i;
/** A component is a custom element with the product's prefix (project.yaml → frontend.prefix: ht-button). */
const COMPONENT_TAG = /<([a-z][a-z0-9]*-[a-z0-9-]+)\b/g;
const COMPONENT_NAME = /^[a-z][a-z0-9]*-[a-z0-9-]+$/;
const TEMPLATE_NAME = /<template\b[^>]*\bdata-component\s*=\s*"([^"]*)"/gi;
const TEMPLATE_OPENING = /<template\b[^>]*\bdata-component\s*=\s*"[^"]*"[^>]*>/gi;
const COMPONENT_ATTRIBUTE = /\bdata-component\s*=\s*"([^"]*)"/i;
const BASE_ATTRIBUTE = /\bdata-base\s*=\s*"([^"]*)"/i;
/** What a component is built on: a component of the stack's library (p-select) or semantic HTML. */
const COMPONENT_BASE = /^(?:native|p-[a-z]+(?:-[a-z]+)*)$/;
/** `<ht-icon>` is drawn by the runtime itself, unless the design system has a template of that name. */
const ICON_SUFFIX = '-icon';
/** The brand's icon folder: the prototype and the app draw every icon from it, by name. */
const ICONS_FOLDER = 'frontend/public/brand/icons';
/** An icon a page names: `<ht-icon name="…">` or a component's `icon="…"`. */
const NAMED_ICON = /<[a-z][a-z0-9]*-icon\b[^>]*?\sname="([a-z0-9-]+)"|\sicon="([a-z0-9-]+)"/g;
/** The app draws an icon file with `<use href="….svg#icon">`: its root is `#icon`. */
const ICON_ROOT = /<svg\b[^>]*\sid="icon"/;
const EXPORT_COMMAND = 'node public/mockups/_factory/export-icons.mjs';
/** Controls a screen takes from the design system, never draws itself. */
const BARE_CONTROL = /<(button|input|select|textarea)\b/gi;

/** A rule of the markup, the text it finds and what to do instead. */
interface MarkupRule {
  readonly pattern: RegExp;
  readonly message: string;
}

const EVERY_PAGE_RULES: readonly MarkupRule[] = [
  { pattern: /<style\b/i, message: "a <style> block; use the theme's classes" },
  { pattern: /\sstyle\s*=\s*"/i, message: 'a style="…" attribute; use the theme\'s classes' },
  {
    pattern: /<svg\b/i,
    message: `an inline <svg>; draw icons with <ht-icon name="…">, a file of ${ICONS_FOLDER}/`,
  },
  {
    pattern: /<[a-z][a-z0-9]*-icon\b[^>]*\ssrc\s*=/i,
    message: `an icon by src; name it (<ht-icon name="wifi">): every icon is ${ICONS_FOLDER}/<name>.svg`,
  },
];

const formatProblem = (file: string, message: string): string => `${file}: ${message}`;

const readPage = (root: string, file: string): string | null => {
  const path = join(root, file);
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
};

/** The components the design system defines. */
export function listDefinedComponents(root: string): Set<string> {
  const text = readPage(root, COMPONENTS_FILE) ?? '';
  return new Set([...text.matchAll(TEMPLATE_NAME)].map(match => match[1] ?? ''));
}

const findRuleProblems = (file: string, text: string): string[] =>
  EVERY_PAGE_RULES.filter(rule => rule.pattern.test(text)).map(rule =>
    formatProblem(file, rule.message)
  );

/** The classes of a page that write a colour value or a palette's step instead of a brand token. */
export function findColourValues(file: string, text: string): string[] {
  const coloured = [...text.matchAll(CLASS_ATTRIBUTE)]
    .map(match => match[1] ?? '')
    .filter(value => COLOUR_VALUE.test(value) || PALETTE_STEP.test(value));
  return [...new Set(coloured)].map(value =>
    formatProblem(
      file,
      `class="${value}" writes a colour value or a step of a palette; use the brand's colour tokens (the semantic ones the theme defines), which the frontend ports as they are`
    )
  );
}

/** The page links the theme and the runtime, and no stylesheet of its own. */
function findHeadProblems(file: string, text: string): string[] {
  const stylesheets = [...text.matchAll(STYLESHEET_LINK)].map(
    match => LINK_TARGET.exec(match[0])?.[1] ?? ''
  );
  return [
    ...(stylesheets.includes(THEME_STYLESHEET)
      ? []
      : [
          formatProblem(
            file,
            `links no ${THEME_STYLESHEET}: the mockup is drawn on the product's theme`
          ),
        ]),
    ...stylesheets
      .filter(href => href !== THEME_STYLESHEET)
      .map(href =>
        formatProblem(file, `links its own stylesheet ${href}; use the theme's classes`)
      ),
    ...(RUNTIME_SCRIPT.test(text)
      ? []
      : [
          formatProblem(
            file,
            'does not load /mockups/_factory/mockup-runtime.js: its components and icons are not drawn'
          ),
        ]),
  ];
}

/** A screen: no bare control, and every component it uses is a template of the design system. */
function findScreenProblems(file: string, text: string, defined: ReadonlySet<string>): string[] {
  const controls = [...new Set([...text.matchAll(BARE_CONTROL)].map(match => match[1] ?? ''))].map(
    tag =>
      formatProblem(
        file,
        `a bare <${tag}>; a screen takes its controls from the design system (<ht-…> of components.html)`
      )
  );
  const unknown = [...new Set([...text.matchAll(COMPONENT_TAG)].map(match => match[1] ?? ''))]
    .filter(tag => !tag.endsWith(ICON_SUFFIX) && !defined.has(tag))
    .map(tag => formatProblem(file, `<${tag}> is not a template of components.html; add it there`));
  return [...controls, ...unknown];
}

const findTemplateNameProblems = (defined: ReadonlySet<string>): string[] =>
  [...defined]
    .filter(name => !COMPONENT_NAME.test(name))
    .map(name =>
      formatProblem(
        COMPONENTS_FILE,
        `data-component="${name}" is not a component tag: the product's prefix and a name (ht-button, ht-hotel-card)`
      )
    );

/**
 * Every template names its base, and the variants of one component the same one: the library
 * component the frontend wraps, or native HTML (screen-design → Design system, DEF-DS-07).
 */
function findTemplateBaseProblems(text: string): string[] {
  const bases = new Map<string, Set<string>>();
  for (const [opening] of text.matchAll(TEMPLATE_OPENING)) {
    const name = COMPONENT_ATTRIBUTE.exec(opening)?.[1] ?? '';
    const base = BASE_ATTRIBUTE.exec(opening)?.[1] ?? '';
    bases.set(name, new Set([...(bases.get(name) ?? []), base]));
  }
  return [...bases].flatMap(([name, named]) => {
    if (named.size > 1)
      return [
        formatProblem(
          COMPONENTS_FILE,
          `the variants of ${name} name different bases (${[...named].join(', ')}): one component, one base`
        ),
      ];
    const [base = ''] = named;
    if (COMPONENT_BASE.test(base)) return [];
    return [
      formatProblem(
        COMPONENTS_FILE,
        base
          ? `${name}: data-base="${base}" is neither a library component (p-select) nor native`
          : `${name} names no base: data-base="p-…" for the library component it is (p-button, p-select) or data-base="native"`
      ),
    ];
  });
}

const TEMPLATE_BLOCK =
  /<template\b([^>]*\bdata-component\s*=\s*"[^"]*"[^>]*)>([\s\S]*?)<\/template>/gi;
const LIBRARY_BASE = /^p-/;
/** An element that carries classes; group 1 its tag, group 2 its attributes. */
const STYLED_ELEMENT = /<([a-z][\w-]*)\b([^>]*\bclass\s*=\s*"[^"]*"[^>]*)>/gi;
const PART_ATTRIBUTE = /\bdata-pt\s*=\s*"[^"]+"/i;
/** Another component of the design system inside a template: composition, no part of the library. */
const NESTED_COMPONENT = /^[a-z]+-/;

/**
 * A library-based template says which part of the library each of its styled elements stands for
 * (`data-pt="pcToggleButton.root"`): the frontend gives each part those classes through `pt`, so
 * an element that names no part cannot be built as drawn (run-12: 51 of 79 «not as the mockup»
 * findings were library-based components drawn as markup the library does not render).
 */
function findLibraryPartProblems(text: string): string[] {
  return [...text.matchAll(TEMPLATE_BLOCK)].flatMap(([, opening = '', body = '']) => {
    const name = COMPONENT_ATTRIBUTE.exec(opening)?.[1] ?? '';
    const base = BASE_ATTRIBUTE.exec(opening)?.[1] ?? '';
    if (!LIBRARY_BASE.test(base)) return [];
    const unnamed = [...body.matchAll(STYLED_ELEMENT)].filter(
      ([, tag = '', attributes = '']) =>
        !NESTED_COMPONENT.test(tag) && !PART_ATTRIBUTE.test(attributes)
    );
    if (!unnamed.length) return [];
    const tags = [...new Set(unnamed.map(([, tag = '']) => `<${tag}>`))].join(', ');
    return [
      formatProblem(
        COMPONENTS_FILE,
        `${name} (${base}): ${unnamed.length} element(s) with classes name no part of the library (${tags}): give each data-pt="<part>" from the library's own list (run.mjs --pt ${base}), or leave out an element the library does not have (screen-design → Design system)`
      ),
    ];
  });
}

/**
 * Every icon a page names is a file of the brand's folder with the root `#icon` (run-11: three icons
 * the mockups named were missing in the app). A PrimeIcon the designer exports, an own icon he draws.
 */
function findIconProblems(root: string, file: string, text: string): string[] {
  const names = new Set([...text.matchAll(NAMED_ICON)].map(match => match[1] ?? match[2] ?? ''));
  return [...names].flatMap(name => {
    const icon = `${ICONS_FOLDER}/${name}.svg`;
    const markup = readPage(root, icon);
    if (markup === null)
      return [
        formatProblem(
          file,
          `the icon '${name}' has no file ${icon}: export the PrimeIcons the mockups name (${EXPORT_COMMAND} in frontend/) or draw an own icon there`
        ),
      ];
    return ICON_ROOT.test(markup)
      ? []
      : [
          formatProblem(
            icon,
            'the root <svg> has no id="icon": the app draws it with <use href="….svg#icon">'
          ),
        ];
  });
}

function findPageProblems(root: string, file: string, defined: ReadonlySet<string>): string[] {
  const text = readPage(root, file);
  if (text === null) return [];
  return [
    ...findRuleProblems(file, text),
    ...findColourValues(file, text),
    ...findHeadProblems(file, text),
    ...findIconProblems(root, file, text),
    ...(file === COMPONENTS_FILE
      ? [...findTemplateBaseProblems(text), ...findLibraryPartProblems(text)]
      : findScreenProblems(file, text, defined)),
  ];
}

/** Files of the prototype a designer may not write: the runtime and stylesheets of its own. */
const findForbiddenFiles = (result: Pick<AgentResult, 'changedFiles'>): string[] =>
  result.changedFiles
    .map(change => change.path)
    .filter(path => path.startsWith(RUNTIME_FOLDER) || OWN_STYLESHEET.test(path))
    .map(path =>
      formatProblem(
        path,
        path.startsWith(RUNTIME_FOLDER)
          ? "the prototype's runtime is the Factory's; leave _factory/ unchanged"
          : "a stylesheet of the mockups; use the theme's classes"
      )
    );

export function checkMockupMarkup(
  result: Pick<AgentResult, 'screenDesign' | 'changedFiles'>,
  root: string | null
): GateVerdict {
  if (!result.screenDesign || !root)
    return judgeProblems([], () => 'not a screen design with mockups to check');
  const pages = listChangedMockups(result);
  const defined = listDefinedComponents(root);
  const problems = [
    ...findForbiddenFiles(result),
    ...(pages.includes(COMPONENTS_FILE) ? findTemplateNameProblems(defined) : []),
    ...pages.flatMap(file => findPageProblems(root, file, defined)),
  ];
  return judgeProblems(
    problems,
    () => `${pages.length} mockup(s) on the theme's classes and the design system's components`
  );
}
