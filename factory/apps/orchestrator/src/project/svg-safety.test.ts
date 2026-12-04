import assert from 'node:assert/strict';
import test from 'node:test';
import { describeUnsafeSvg, findUnsafeSvgParts } from './svg-safety.ts';

const PLAIN =
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24"><style>.a{fill:#123}</style><path class="a" d="M0 0h24v24H0z"/><use href="#icon"/></svg>';

test('a plain SVG of the brand passes: shapes, styles, the namespace and a link inside the file (S-5)', () => {
  assert.deepEqual(findUnsafeSvgParts(PLAIN), []);
  assert.equal(describeUnsafeSvg('logo.svg', PLAIN), null);
});

test('active content is refused: scripts, handlers, embedded pages, javascript: and external links (S-5)', () => {
  const cases = [
    '<svg><script>fetch("/api/factory/reset",{method:"POST"})</script></svg>',
    '<svg onload="alert(1)"><path d="M0 0"/></svg>',
    '<svg><foreignObject><body xmlns="http://www.w3.org/1999/xhtml"/></foreignObject></svg>',
    '<svg><a href="javascript:alert(1)"><path d="M0 0"/></a></svg>',
    '<svg><image href="https://example.com/track.png"/></svg>',
    '<svg><iframe src="x"/></svg>',
    '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg>&x;</svg>',
  ];
  for (const svg of cases) assert.ok(findUnsafeSvgParts(svg).length > 0, svg);
  assert.match(describeUnsafeSvg('logo.svg', cases[0]!) ?? '', /logo\.svg .*<script>/);
});
