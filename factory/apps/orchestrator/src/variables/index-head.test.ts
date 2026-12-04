// The generated block of the page's head: the title, the icon and the fonts' links, from the
// product's variables, between the Factory's markers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FontLinkRel, type FontLink } from './brand-fonts.ts';
import { placeHeadBlock } from './index-head.ts';

const INDEX = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
  </head>
  <body></body>
</html>
`;
const LINKS: readonly FontLink[] = [
  { rel: FontLinkRel.Preconnect, href: 'https://fonts.googleapis.com' },
  { rel: FontLinkRel.Preconnect, href: 'https://fonts.gstatic.com', crossorigin: true },
];

test("the head's block: the title, the icon, then the fonts' links; placed once, replaced, removed when empty", () => {
  const head = {
    title: 'Nova Stay',
    favicon: 'frontend/public/brand/favicon.svg',
    fontLinks: LINKS,
  };
  const placed = placeHeadBlock(INDEX, head);
  assert.match(
    placed,
    /<meta charset="utf-8" \/>\n {4}<!-- <product-variables> identity\.name, brand\.favicon and brand\.fonts[^\n]*-->\n {4}<title>Nova Stay<\/title>\n {4}<link rel="icon" type="image\/svg\+xml" href="\/brand\/favicon\.svg" \/>\n {4}<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com" \/>\n/
  );
  assert.match(
    placed,
    /<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin \/>/
  );
  assert.match(placed, /<!-- <\/product-variables> -->\n {2}<\/head>/);
  assert.equal(placeHeadBlock(placed, head), placed, 'generating again changes nothing');
  const renamed = placeHeadBlock(placed, { ...head, title: 'Hata & Co' });
  assert.equal(renamed.match(/<product-variables>/g)?.length, 1, 'one block, replaced');
  assert.match(renamed, /<title>Hata &amp; Co<\/title>/, 'the name as HTML reads it');
  assert.equal(placeHeadBlock(placed, { fontLinks: [] }), INDEX);
});

test("the icon's type follows its file: SVG, PNG or ICO; another file goes without one", () => {
  const iconOf = (favicon: string): string =>
    /<link rel="icon"[^>]*\/>/.exec(placeHeadBlock(INDEX, { favicon, fontLinks: [] }))?.[0] ?? '';
  assert.equal(
    iconOf('frontend/public/brand/favicon.png'),
    '<link rel="icon" type="image/png" href="/brand/favicon.png" />'
  );
  assert.equal(
    iconOf('frontend/public/brand/favicon.ICO'),
    '<link rel="icon" type="image/x-icon" href="/brand/favicon.ICO" />'
  );
  assert.equal(
    iconOf('frontend/public/brand/favicon.webp'),
    '<link rel="icon" href="/brand/favicon.webp" />'
  );
});
