// The designer draws mockups only with the theme's classes and the design system's components, and
// draws nothing twice (run-8: own stylesheets, pasted SVGs, a search form copied into every state).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GateOutcome } from '../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../runtime/provider.ts';
import { checkMockupDuplicates, checkMockupMarkup } from './consistency-gates.ts';

const FOLDER = 'frontend/public/mockups';
const HEAD = `<head><meta charset="utf-8"><link rel="stylesheet" href="/styles.css">
<script type="module" src="/mockups/_factory/mockup-runtime.js"></script></head>`;
const COMPONENTS = `<!doctype html><html lang="uk">${HEAD}<body>
<template data-component="ht-button" data-variant="primary" data-base="p-button"><button data-pt="root" class="h-11 bg-primary"><slot></slot></button></template>
<template data-component="ht-hotel-card" data-base="native"><article class="rounded-card bg-canvas"><slot></slot></article></template>
</body></html>`;

const ICONS_FOLDER = 'frontend/public/brand/icons';
/** The brand's icons the pages name: the root of each is #icon. */
const ICONS = {
  wifi: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" id="icon"></svg>',
};

function writePrototype(
  pages: Readonly<Record<string, string>>,
  icons: Readonly<Record<string, string>> = ICONS
): string {
  const root = mkdtempSync(join(tmpdir(), 'mockup-markup-'));
  mkdirSync(join(root, FOLDER), { recursive: true });
  mkdirSync(join(root, ICONS_FOLDER), { recursive: true });
  for (const [name, html] of Object.entries(pages)) writeFileSync(join(root, FOLDER, name), html);
  for (const [name, svg] of Object.entries(icons))
    writeFileSync(join(root, ICONS_FOLDER, `${name}.svg`), svg);
  return root;
}

const designOf = (...names: string[]): AgentResult =>
  ({
    changedFiles: names.map(name => ({ path: `${FOLDER}/${name}`, change: 'added' })),
    screenDesign: {
      file: 'docs/design/screens/hotels.md',
      screens: ['hotels'],
      mockups: [{ name: 'hotels', path: '/mockups/hotels.html' }],
    },
  }) as unknown as AgentResult;

const messagesOf = (verdict: ReturnType<typeof checkMockupMarkup>): string =>
  verdict.findings?.map(finding => finding['message']).join('\n') ?? '';

function withPrototype(
  pages: Readonly<Record<string, string>>,
  check: (root: string) => void,
  icons?: Readonly<Record<string, string>>
) {
  const root = writePrototype(pages, icons);
  try {
    check(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('mockup-markup: a screen of components and layout classes passes', () => {
  const screen = `<!doctype html><html lang="uk">${HEAD}<body class="bg-background">
    <main class="grid gap-4 lg:grid-cols-3"><ht-hotel-card><ht-icon name="wifi" class="size-5"></ht-icon>
    <ht-button variant="primary" href="/mockups/hotel.html">Переглянути</ht-button></ht-hotel-card>
    <a href="#empty">Порожньо</a></main></body></html>`;
  withPrototype({ 'components.html': COMPONENTS, 'hotels.html': screen }, root => {
    const verdict = checkMockupMarkup(designOf('components.html', 'hotels.html'), root);
    assert.equal(verdict.outcome, GateOutcome.Pass, messagesOf(verdict));
  });
});

test('mockup-markup: own styles, colours, svg, bare controls and unknown components fail', () => {
  const screen = `<!doctype html><html lang="uk"><head><link rel="stylesheet" href="/mockups/hotels.css"></head>
    <body><style>.btn{}</style><div style="color:red" class="bg-[#ff0000]"><svg></svg>
    <button>Знайти</button><input><ht-search-panel></ht-search-panel></div></body></html>`;
  withPrototype({ 'components.html': COMPONENTS, 'hotels.html': screen }, root => {
    const result = designOf('hotels.html');
    const withFiles = {
      ...result,
      changedFiles: [
        ...result.changedFiles,
        { path: `${FOLDER}/hotels.css`, change: 'added' },
        { path: `${FOLDER}/_factory/mockup-runtime.js`, change: 'modified' },
      ],
    } as unknown as AgentResult;
    const text = messagesOf(checkMockupMarkup(withFiles, root));
    for (const expected of [
      /hotels\.css: a stylesheet of the mockups/,
      /_factory\/mockup-runtime\.js: the prototype's runtime is the Factory's/,
      /a <style> block/,
      /a style="…" attribute/,
      /an inline <svg>/,
      /writes a colour value/,
      /links no \/styles\.css/,
      /links its own stylesheet \/mockups\/hotels\.css/,
      /does not load \/mockups\/_factory\/mockup-runtime\.js/,
      /a bare <button>/,
      /a bare <input>/,
      /<ht-search-panel> is not a template of components\.html/,
    ])
      assert.match(text, expected);
  });
});

test('mockup-markup: controls belong in components.html, whose templates are ht-* tags', () => {
  const components = COMPONENTS.replace(
    '</body>',
    '<template data-component="button"></template></body>'
  );
  withPrototype({ 'components.html': components }, root => {
    const text = messagesOf(checkMockupMarkup(designOf('components.html'), root));
    assert.doesNotMatch(text, /a bare <button>/);
    assert.match(text, /data-component="button" is not a component tag/);
  });
});

const SEARCH_FORM = `<form class="grid gap-3"><div class="field"><span class="label">Куди</span>
  <div class="box"><span class="value">Яремче</span></div></div><div class="field"><span class="label">Дати</span>
  <div class="box"><span class="value">12–15</span></div></div><div class="field"><span class="label">Гості</span></div></form>`;
const pageWith = (content: string): string =>
  `<!doctype html><html lang="uk">${HEAD}<body>${content}</body></html>`;

test('mockup-duplicates: a block drawn twice on one screen or across screens fails', () => {
  withPrototype(
    {
      'components.html': COMPONENTS,
      'hotels.html': pageWith(
        `<section id="list">${SEARCH_FORM}</section><section id="empty">${SEARCH_FORM}</section>`
      ),
      'home.html': pageWith(SEARCH_FORM),
    },
    root => {
      const verdict = checkMockupDuplicates(designOf('hotels.html'), root);
      assert.equal(verdict.outcome, GateOutcome.Fail);
      const text = messagesOf(verdict);
      assert.match(
        text,
        /drawn 3 times \(.*home\.html:\d+, .*hotels\.html:\d+, .*hotels\.html:\d+\)/
      );
      assert.equal(verdict.findings?.length, 1, 'overlapping windows of one block are one finding');
    }
  );
});

test("mockup-duplicates: components cut a block; copies only in other tasks' screens are not this one's", () => {
  const shared = '<ht-hotel-card>A</ht-hotel-card><ht-hotel-card>B</ht-hotel-card>';
  withPrototype(
    {
      'components.html': COMPONENTS,
      'hotels.html': pageWith(
        `<main class="grid">${shared}</main><main class="grid">${shared}</main>`
      ),
      'home.html': pageWith(SEARCH_FORM),
      'about.html': pageWith(SEARCH_FORM),
    },
    root => {
      const verdict = checkMockupDuplicates(designOf('hotels.html'), root);
      assert.equal(verdict.outcome, GateOutcome.Pass, messagesOf(verdict));
    }
  );
});

test('mockup-duplicates: the index lists the screens; its list is no block to share', () => {
  const links = Array.from(
    { length: 12 },
    (_, index) => `<li><a class="text-link" href="/mockups/s${index}.html">S${index}</a></li>`
  ).join('');
  withPrototype(
    {
      'components.html': COMPONENTS,
      'index.html': pageWith(`<ul class="flex">${links}</ul>`),
      'hotels.html': pageWith('<main class="grid"><ht-hotel-card>A</ht-hotel-card></main>'),
    },
    root => {
      const verdict = checkMockupDuplicates(designOf('hotels.html', 'index.html'), root);
      assert.equal(verdict.outcome, GateOutcome.Pass, messagesOf(verdict));
    }
  );
});

test("mockup-duplicates: a variable's mark is text, not a block (DEF-DS-06)", () => {
  const card = (hotel: string) =>
    `<li><ht-booking-card><img slot="photo" src="/a.webp" alt="" />` +
    `<span slot="title"><data value="hotelName">${hotel}</data></span>` +
    `<span slot="place"><data value="city">Яремче</data></span>` +
    `<span slot="dates"><data value="period">12 – 15 груд.</data></span>` +
    `<span slot="facts"><data value="guests">2</data> гості · <data value="nights">3</data> ночі</span>` +
    `<span slot="price"><data value="price">9 600 ₴</data></span></ht-booking-card></li>`;
  withPrototype(
    {
      'components.html': COMPONENTS,
      'profile.html': pageWith(`<ul class="flex">${['A', 'B', 'C'].map(card).join('')}</ul>`),
    },
    root => {
      const verdict = checkMockupDuplicates(designOf('profile.html'), root);
      assert.equal(verdict.outcome, GateOutcome.Pass, messagesOf(verdict));
    }
  );
});

test('mockup-markup: every template names its base, one per component (DEF-DS-07)', () => {
  const components = `<!doctype html><html lang="uk">${HEAD}<body>
<template data-component="ht-button" data-variant="primary" data-base="p-button"><button data-pt="root" class="bg-primary"><slot></slot></button></template>
<template data-component="ht-button" data-variant="secondary" data-base="native"><button class="border"><slot></slot></button></template>
<template data-component="ht-select" data-base="select"><div class="h-11"></div></template>
<template data-component="ht-card"><article class="bg-canvas"><slot></slot></article></template>
<template data-component="ht-badge" data-base="native"><span class="rounded-full"><slot></slot></span></template>
</body></html>`;
  withPrototype({ 'components.html': components }, root => {
    const messages = messagesOf(checkMockupMarkup(designOf('components.html'), root));
    assert.match(messages, /variants of ht-button name different bases/);
    assert.match(messages, /ht-select: data-base="select" is neither/);
    assert.match(messages, /ht-card names no base/);
    assert.doesNotMatch(messages, /ht-badge/);
  });
});

test('mockup-markup: every icon a page names is a file of the brand with the root #icon', () => {
  const screen = `<!doctype html><html lang="uk">${HEAD}<body><main>
    <ht-icon name="wifi"></ht-icon><ht-icon name="chart-bar"></ht-icon>
    <ht-button variant="primary" icon="download">Завантажити</ht-button>
    <ht-icon src="/brand/icons/wifi.svg"></ht-icon></main></body></html>`;
  withPrototype(
    { 'components.html': COMPONENTS, 'reports.html': screen },
    root => {
      const text = messagesOf(checkMockupMarkup(designOf('reports.html'), root));
      assert.match(
        text,
        /the icon 'chart-bar' has no file frontend\/public\/brand\/icons\/chart-bar\.svg: export/
      );
      assert.match(
        text,
        /frontend\/public\/brand\/icons\/download\.svg: the root <svg> has no id="icon"/
      );
      assert.match(text, /an icon by src; name it/);
      assert.doesNotMatch(text, /'wifi'/);
    },
    { ...ICONS, download: '<svg viewBox="0 0 20 20"></svg>' }
  );
});

test('mockup markup: a step of a palette is refused as the frontend refuses it (run-11, N-05)', async () => {
  const { findColourValues } = await import('./consistency/mockup-markup-gates.ts');
  const problems = findColourValues(
    'frontend/public/mockups/components.html',
    '<p class="flex text-neutral-700 md:hover:bg-rose-50">a</p><p class="text-text-secondary">b</p>'
  );
  assert.equal(problems.length, 1);
  assert.match(problems[0] ?? '', /text-neutral-700 .*step of a palette/);
});

test('mockup-markup: a library-based template names the part of the library each styled element stands for (run-12)', () => {
  const components = `<!doctype html><html lang="uk">${HEAD}<body>
<template data-component="ht-segmented" data-base="p-selectbutton"><div data-pt="root" class="inline-flex"><button data-pt="pcToggleButton.root" class="px-4"><ht-icon name="wifi" class="size-5"></ht-icon><slot></slot></button></div></template>
<template data-component="ht-select" data-base="p-select"><div data-pt="root" class="h-11"><span class="truncate"></span><div class="absolute"></div></div></template>
<template data-component="ht-card" data-base="native"><article class="bg-canvas"><slot></slot></article></template>
</body></html>`;
  withPrototype({ 'components.html': components }, root => {
    const messages = messagesOf(checkMockupMarkup(designOf('components.html'), root));
    assert.match(
      messages,
      /ht-select \(p-select\): 2 element\(s\) with classes name no part of the library \(<span>, <div>\)/
    );
    assert.match(messages, /run\.mjs --pt p-select/);
    assert.doesNotMatch(
      messages,
      /ht-segmented|ht-card/,
      'named parts, a nested component and native pass'
    );
  });
});
