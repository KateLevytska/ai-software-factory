// Runtime of the clickable prototype (the Factory's file: agents never edit it). A mockup
// (frontend/public/mockups/<screen>.html) is written with the components of the design system,
// `<ht-button variant="primary">Знайти</ht-button>`, as the product's Angular templates will be. This
// script draws each of them from its template in components.html, so the owner clicks through
// finished screens and every screen shares one drawing of each component.
//
//   <link rel="stylesheet" href="/styles.css" />
//   <script type="module" src="/mockups/_factory/mockup-runtime.js"></script>
//
// components.html: <template data-component="ht-button" data-variant="primary">…<slot></slot>…</template>
// - `variant="…"` picks the template of that variant, else the component's template without one;
// - `<slot>` takes the element's content, `<slot name="icon">` its children with `slot="icon"`;
//   a slot with nothing to take keeps its own content (the sample the showcase shows);
// - the element's other attributes (href, aria-*, disabled, class, id…) go to the template's root.
// <ht-icon name="search"> is the brand's icon /brand/icons/search.svg — the one folder the app draws
// icons from too (a PrimeIcon the designer exported with export-icons.mjs, or an own icon) —, drawn
// inline in the colour of the text around it; an icon without its file is marked missing. The tags carry the product's prefix
// (project.yaml → frontend.prefix; `ht` in these examples): any custom element (a tag with a hyphen)
// is a component, and one ending in `-icon` without a template of its own is an icon.
// A variable in an attribute is marked like one in a text (DEF-DS-06): `<img src="/brand/logo.svg"
// alt="" data-alt="productName">` takes its alt from the page's `<data value="productName">` (or a
// template's), so no mockup spells the product's name twice (run-12: the logo's alt kept "PickMe");
// `data-aria-label` and `data-title` fill a link's name and a tooltip the same way.
// The brand's fonts load as in the app: the page's head gets the links the Factory generates into
// product-values.json (DEF-DS-08), the same ones as the app's index.html; /styles.css has the tokens.
// The page's `<html lang>` is the product's locale from the same file (identity.locale), as the
// app's: a mockup does not write its own.

const COMPONENTS_URL = '/mockups/components.html';
const SCREENS_URL = '/mockups/index.html';
const ICONS_URL = '/brand/icons/';
/** The product's values (productName…), its locale and its fonts' links the Factory generates from product.variables.yaml. */
const PRODUCT_VALUES_URL = '/brand/product-values.json';
/** The CORS mode of a link with `crossorigin`: the font files are fetched without credentials. */
const ANONYMOUS = 'anonymous';
/** A custom element: the tag of a component of the design system. */
const isCustomElement = element => element.localName.includes('-');
const ICON_SUFFIX = '-icon';
/** Attributes the runtime reads itself; they are not copied to the drawn component. */
const COMPONENT_ATTRIBUTES = new Set(['variant', 'slot']);
const ICON_ATTRIBUTES = new Set(['name', 'label', 'slot']);
/** A safety stop: a template that contains its own component would never end. */
const MAX_EXPANSIONS = 10_000;
/** Attributes a mockup marks as a variable: `data-<attribute>="<field>"`. */
const MARKED_ATTRIBUTES = ['alt', 'aria-label', 'title'];
const MISSING_MARK = 'outline: 2px dashed #d00; outline-offset: 2px;';
const TEXT = {
  uk: { screens: 'Екрани', missing: 'Немає в components.html' },
  en: { screens: 'Screens', missing: 'Not in components.html' },
};

/** The panel's words in the page's language (`uk-UA` → uk), else in English. */
const readText = () => TEXT[document.documentElement.lang.split('-')[0]] ?? TEXT.en;

const buildKey = (name, variant) => (variant ? `${name}:${variant}` : name);

async function fetchDocument(url) {
  const response = await fetch(url);
  if (!response.ok) return null;
  return new DOMParser().parseFromString(await response.text(), 'text/html');
}

/** The templates of the design system, by component and variant. */
function collectTemplates(source) {
  const templates = new Map();
  for (const template of source.querySelectorAll('template[data-component]'))
    templates.set(buildKey(template.dataset.component, template.dataset.variant), template);
  return templates;
}

const isOnComponentsPage = () => location.pathname === COMPONENTS_URL;

async function loadTemplates() {
  const source = isOnComponentsPage() ? document : await fetchDocument(COMPONENTS_URL);
  return source ? collectTemplates(source) : new Map();
}

/** The element's content a slot takes: by slot name, or everything without one. */
function pickSlotted(element, name) {
  const nodes = [...element.childNodes];
  if (name) return nodes.filter(node => node.getAttribute?.('slot') === name);
  return nodes.filter(node => !node.getAttribute?.('slot'));
}

const hasContent = nodes =>
  nodes.some(node => node.nodeType === Node.ELEMENT_NODE || node.textContent.trim());

function fillSlots(drawing, element) {
  for (const slot of drawing.querySelectorAll('slot')) {
    const slotted = pickSlotted(element, slot.getAttribute('name'));
    slot.replaceWith(...(hasContent(slotted) ? slotted : [...slot.childNodes]));
  }
}

function copyAttributes(element, root, skipped) {
  for (const { name, value } of element.attributes) {
    if (skipped.has(name)) continue;
    if (name === 'class') root.classList.add(...element.classList);
    else root.setAttribute(name, value);
  }
}

function markMissing(element) {
  element.setAttribute('style', MISSING_MARK);
  element.title = `${readText().missing}: ${element.localName}`;
  element.dataset.htMissing = '';
}

/** Draws one component in place of its element. */
function expandComponent(element, templates) {
  const name = element.localName;
  const variant = element.getAttribute('variant');
  const template = templates.get(buildKey(name, variant)) ?? templates.get(name);
  if (!template) return markMissing(element);
  const drawing = template.content.cloneNode(true);
  fillSlots(drawing, element);
  const root = drawing.firstElementChild;
  if (root) {
    copyAttributes(element, root, COMPONENT_ATTRIBUTES);
    root.dataset.ht = name;
  }
  element.replaceWith(drawing);
}

async function readIconMarkup(element) {
  const response = await fetch(`${ICONS_URL}${element.getAttribute('name')}.svg`);
  return response.ok ? response.text() : null;
}

/** An icon inline, 1em by default, in the colour of the text (`currentColor`). */
async function expandIcon(element) {
  const markup = await readIconMarkup(element);
  const icon = document.createElement('span');
  copyAttributes(element, icon, ICON_ATTRIBUTES);
  icon.dataset.ht = element.localName;
  icon.style.display = 'inline-flex';
  if (!element.getAttribute('class')) Object.assign(icon.style, { width: '1em', height: '1em' });
  const label = element.getAttribute('label');
  if (label) {
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', label);
  } else icon.setAttribute('aria-hidden', 'true');
  if (markup) icon.innerHTML = markup;
  else markMissing(icon);
  const svg = icon.querySelector('svg');
  // The file's root is #icon for the app's <use>; drawn inline many times, it keeps no id.
  svg?.removeAttribute('id');
  svg?.setAttribute('width', '100%');
  svg?.setAttribute('height', '100%');
  // An HTML parser has no self-closing custom elements: `<ht-icon … />Увійти` leaves the icon open,
  // and what follows it becomes its children. They are the page's content, so they stay, after
  // the icon (run-11: every hotel card lost its place next to the map-marker icon).
  element.replaceWith(icon, ...element.childNodes);
}

/** An icon: `<…-icon>` the design system has no template for. */
const isIcon = (element, templates) =>
  element.localName.endsWith(ICON_SUFFIX) && !templates.has(element.localName);

const isUnexpanded = (element, templates) =>
  isCustomElement(element) && !isIcon(element, templates) && !('htMissing' in element.dataset);

/** The first component still to draw, outside templates: outer components come first. */
const findNextComponent = (root, templates) =>
  [...root.querySelectorAll('*')].find(element => isUnexpanded(element, templates)) ?? null;

function expandComponents(root, templates) {
  for (let count = 0; count < MAX_EXPANSIONS; count += 1) {
    const element = findNextComponent(root, templates);
    if (!element) return;
    expandComponent(element, templates);
  }
}

const expandIcons = (root, templates) =>
  Promise.all(
    [...root.querySelectorAll('*')].filter(element => isIcon(element, templates)).map(expandIcon)
  );

async function draw(root, templates) {
  expandComponents(root, templates);
  await expandIcons(root, templates);
}

/** The text of a field's mark, `<data value="<field>">`, in the first source that has one. */
export function readFieldValue(sources, field) {
  for (const source of sources) {
    const mark = source.querySelector(`data[value="${field}"]`);
    if (mark) return mark.textContent.trim();
  }
  return null;
}

/**
 * Fills every marked attribute (`data-alt="productName"`) from the product's value of its field,
 * else from its field's mark.
 */
export function fillMarkedAttributes(root, sources, values = {}) {
  for (const attribute of MARKED_ATTRIBUTES)
    for (const element of root.querySelectorAll(`[data-${attribute}]`)) {
      const field = element.getAttribute(`data-${attribute}`);
      const value = values[field] ?? readFieldValue(sources, field);
      if (value !== null) element.setAttribute(attribute, value);
    }
}

/**
 * Every mark of a product value shows the product's value, never the designer's sample: the name
 * has one home, product.variables.yaml (run-12: the mockups kept the old name after a rename).
 */
export function fillProductValues(root, values) {
  for (const [field, value] of Object.entries(values))
    for (const mark of root.querySelectorAll(`data[value="${field}"]`)) mark.textContent = value;
}

/** The product's generated file: its values and its fonts; empty when it is not there yet (a skeleton). */
async function fetchProductValues() {
  try {
    const response = await fetch(PRODUCT_VALUES_URL);
    return response.ok ? await response.json() : {};
  } catch {
    return {};
  }
}

/**
 * The brand's fonts: each link of product-values.json (`{ rel, href, crossorigin }`) in the page's
 * head, once, so the mockups show the fonts the app loads (DEF-DS-08), never a font of their own.
 */
export function addFontLinks(head, links = []) {
  for (const { rel, href, crossorigin } of links) {
    if (head.querySelector(`link[rel="${rel}"][href="${href}"]`)) continue;
    const link = head.ownerDocument.createElement('link');
    Object.assign(link, { rel, href });
    if (crossorigin) link.crossOrigin = ANONYMOUS;
    head.append(link);
  }
}

/** The page's language: the product's locale (identity.locale), when the file names one. */
export function setPageLanguage(root, locale) {
  if (locale) root.lang = locale;
}

/** Where a field's mark may be: the page, then the templates of the design system. */
const listFieldSources = templates => [
  document,
  ...[...templates.values()].map(template => template.content),
];

/** components.html: every template drawn under its name, so the owner sees the design system. */
function buildShowcase(templates) {
  const showcase = document.createElement('div');
  showcase.dataset.htShowcase = '';
  for (const [key, template] of templates) {
    const section = document.createElement('section');
    section.id = key.replace(':', '--');
    const title = document.createElement('h2');
    title.textContent = key.replace(':', ' · ');
    const sample = document.createElement(template.dataset.component);
    if (template.dataset.variant) sample.setAttribute('variant', template.dataset.variant);
    section.append(title, sample);
    showcase.append(section);
  }
  return showcase;
}

const SCREENS_PANEL_STYLE = {
  position: 'fixed',
  insetInlineEnd: '1rem',
  insetBlockEnd: '1rem',
  zIndex: '2147483647',
  font: '14px/1.4 system-ui, sans-serif',
  color: '#111',
};
const SCREENS_LIST_STYLE = {
  background: '#fff',
  border: '1px solid #ccc',
  borderRadius: '8px',
  padding: '0.5rem 1rem',
  marginBlockEnd: '0.5rem',
  maxBlockSize: '60vh',
  overflow: 'auto',
  boxShadow: '0 4px 16px rgb(0 0 0 / 0.2)',
};

/** The screens of the prototype: the mockups index.html links to. */
async function listScreens() {
  const index = await fetchDocument(SCREENS_URL);
  if (!index) return [];
  return [...index.querySelectorAll('a[href^="/mockups/"]')].map(link => ({
    href: link.getAttribute('href'),
    title: link.textContent.trim(),
  }));
}

function buildScreenList(screens) {
  const list = document.createElement('ul');
  Object.assign(list.style, SCREENS_LIST_STYLE);
  list.hidden = true;
  for (const screen of screens) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    Object.assign(link, { href: screen.href, textContent: screen.title });
    if (screen.href === location.pathname) link.setAttribute('aria-current', 'page');
    item.append(link);
    list.append(item);
  }
  return list;
}

/** A floating list of the screens, so the owner can jump anywhere in the prototype. */
async function addScreensPanel() {
  const screens = await listScreens();
  if (!screens.length) return;
  const panel = document.createElement('nav');
  Object.assign(panel.style, SCREENS_PANEL_STYLE);
  const list = buildScreenList(screens);
  const toggle = document.createElement('button');
  Object.assign(toggle, { type: 'button', textContent: readText().screens });
  Object.assign(toggle.style, { ...SCREENS_LIST_STYLE, cursor: 'pointer', marginBlockEnd: '0' });
  toggle.setAttribute('aria-expanded', 'false');
  toggle.addEventListener('click', () => {
    list.hidden = !list.hidden;
    toggle.setAttribute('aria-expanded', String(!list.hidden));
  });
  panel.append(list, toggle);
  document.body.append(panel);
}

async function start() {
  const product = await fetchProductValues();
  setPageLanguage(document.documentElement, product.locale);
  addFontLinks(document.head, product.fonts?.links);
  const templates = await loadTemplates();
  if (isOnComponentsPage()) document.body.append(buildShowcase(templates));
  await draw(document.body, templates);
  const values = product.values ?? {};
  fillProductValues(document, values);
  fillMarkedAttributes(document.body, listFieldSources(templates), values);
  await addScreensPanel();
  document.documentElement.dataset.prototypeReady = '';
}

// In a browser the page starts it; a test imports the functions alone.
if (globalThis.document) start();
