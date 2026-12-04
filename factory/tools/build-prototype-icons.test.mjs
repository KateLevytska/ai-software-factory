import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatIcon } from './build-prototype-icons.mjs';

test('an icon becomes an SVG document without the renderer keys', () => {
  const icon = {
    svg: { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 20 20', fill: 'none' },
    nodes: [['path', { d: 'M1 1H2', fill: 'currentColor', key: 'abc' }]],
  };
  assert.equal(
    formatIcon(icon),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none"><path d="M1 1H2" fill="currentColor"></path></svg>'
  );
});

test('nested nodes and quotes in attribute values are kept', () => {
  const icon = { svg: {}, nodes: [['g', { id: 'a"b' }, [['rect', { width: 2 }]]]] };
  assert.equal(formatIcon(icon), '<svg><g id="a&quot;b"><rect width="2"></rect></g></svg>');
});
