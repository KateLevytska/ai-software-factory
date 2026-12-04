import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addFontLinks,
  fillMarkedAttributes,
  fillProductValues,
  readFieldValue,
  setPageLanguage,
} from './mockup-runtime.js';

/** A `<data value>` mark as querySelector finds it. */
const buildMark = text => ({ textContent: text });

/** A page or a template's content: its marks by field and the elements of its marked attributes. */
function buildSource(marks, marked = []) {
  return {
    querySelector: selector => {
      const field = /^data\[value="(.+)"\]$/.exec(selector)?.[1];
      return field && marks[field] !== undefined ? buildMark(marks[field]) : null;
    },
    querySelectorAll: selector => (selector === '[data-alt]' ? marked : []),
  };
}

/** An element with attributes, as the DOM gives it. */
function buildElement(attributes) {
  const values = new Map(Object.entries(attributes));
  return {
    getAttribute: name => values.get(name) ?? null,
    setAttribute: (name, value) => values.set(name, value),
  };
}

test('a field takes the text of its mark: the page first, then the templates', () => {
  const page = buildSource({ email: 'olena@mail.com' });
  const templates = buildSource({ productName: '  PickMe ' });
  assert.equal(readFieldValue([page, templates], 'productName'), 'PickMe');
  assert.equal(
    readFieldValue([buildSource({ productName: 'Page' }), templates], 'productName'),
    'Page'
  );
  assert.equal(readFieldValue([page], 'productName'), null);
});

test('the logo takes its alt from the product name’s mark, never a name of its own (run-12)', () => {
  const logo = buildElement({ src: '/brand/logo.svg', alt: '', 'data-alt': 'productName' });
  const unknown = buildElement({ alt: 'kept', 'data-alt': 'city' });
  const page = buildSource({ productName: 'PickMe' }, [logo, unknown]);
  fillMarkedAttributes(page, [page]);
  assert.equal(logo.getAttribute('alt'), 'PickMe');
  assert.equal(unknown.getAttribute('alt'), 'kept', 'a field with no mark leaves the attribute');
});

test('a link’s name and a tooltip are filled like an alt: data-aria-label, data-title', () => {
  const link = buildElement({ href: '/', 'data-aria-label': 'productName' });
  const tip = buildElement({ 'data-title': 'productName', title: 'Hotel Booking' });
  const page = {
    querySelector: () => null,
    querySelectorAll: selector =>
      selector === '[data-aria-label]' ? [link] : selector === '[data-title]' ? [tip] : [],
  };
  fillMarkedAttributes(page, [page], { productName: 'PickMe' });
  assert.equal(link.getAttribute('aria-label'), 'PickMe');
  assert.equal(tip.getAttribute('title'), 'PickMe', 'the product’s value, not the sample');
});

test('the product’s generated name wins over the designer’s sample, in marks and in the logo’s alt (run-12)', () => {
  const logo = buildElement({ src: '/brand/logo.svg', alt: '', 'data-alt': 'productName' });
  const mark = { textContent: 'Hotel Booking' };
  const page = {
    querySelector: () => mark,
    querySelectorAll: selector =>
      selector === '[data-alt]' ? [logo] : selector === 'data[value="productName"]' ? [mark] : [],
  };
  const values = { productName: 'PickMe' };
  fillProductValues(page, values);
  fillMarkedAttributes(page, [page], values);
  assert.equal(mark.textContent, 'PickMe');
  assert.equal(logo.getAttribute('alt'), 'PickMe');
});

/** A page's head as the runtime uses it: its links, found by rel and href. */
function buildHead(existing = []) {
  const links = [...existing];
  const head = {
    links,
    querySelector: selector => {
      const [, rel, href] = /^link\[rel="(.+)"\]\[href="(.+)"\]$/.exec(selector) ?? [];
      return links.find(link => link.rel === rel && link.href === href) ?? null;
    },
    append: link => links.push(link),
  };
  head.ownerDocument = { createElement: () => ({}) };
  return head;
}

test('the brand’s fonts load as in the app: every generated link in the head, once (DEF-DS-08)', () => {
  const stylesheet =
    'https://fonts.googleapis.com/css2?family=Lora:wght@400;500;600;700&display=swap';
  const head = buildHead([{ rel: 'stylesheet', href: '/styles.css' }]);
  const links = [
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: true },
    { rel: 'stylesheet', href: stylesheet },
  ];
  addFontLinks(head, links);
  addFontLinks(head, links);
  assert.deepEqual(
    head.links.map(link => link.href),
    ['/styles.css', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com', stylesheet]
  );
  assert.equal(head.links[2].crossOrigin, 'anonymous', 'the font files are fetched in CORS mode');
  assert.equal(head.links[1].crossOrigin, undefined);
  addFontLinks(head);
  assert.equal(head.links.length, 4, 'a skeleton without fonts adds nothing');
});

test('the page’s language is the product’s locale from product-values.json, none kept without one', () => {
  const root = { lang: 'en' };
  setPageLanguage(root, 'uk-UA');
  assert.equal(root.lang, 'uk-UA');
  setPageLanguage(root, undefined);
  assert.equal(root.lang, 'uk-UA', 'a skeleton without a locale changes nothing');
});
