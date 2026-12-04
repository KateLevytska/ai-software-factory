import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import {
  decodePng,
  describeRedirect,
  describeServedPage,
  findLuminanceRange,
  findRequiredContrast,
  formatColour,
  isRequestedPage,
  layColours,
  listRoleSessions,
  measureLuminance,
  measureTextContrast,
} from './page-audit-core.mjs';

const WHITE = { red: 255, green: 255, blue: 255, alpha: 1 };
const BLACK = { red: 0, green: 0, blue: 0, alpha: 1 };

function writeChunk(type, data) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(data.length, 0);
  header.write(type, 4, 'ascii');
  return Buffer.concat([header, data, Buffer.alloc(4)]);
}

/** A PNG of RGBA rows, each row written with the given filter (the encoder's prediction applied). */
function encodePng(rows, filters) {
  const width = rows[0].length / 4;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(rows.length, 4);
  header[8] = 8;
  header[9] = 6;
  const raw = [];
  rows.forEach((row, index) => {
    const above = index ? rows[index - 1] : new Uint8Array(row.length);
    const filter = filters[index];
    const encoded = row.map((value, offset) => {
      const left = offset >= 4 ? row[offset - 4] : 0;
      const up = above[offset];
      const upLeft = offset >= 4 ? above[offset - 4] : 0;
      const paeth = () => {
        const estimate = left + up - upLeft;
        const [a, b, c] = [left, up, upLeft].map(v => Math.abs(estimate - v));
        return a <= b && a <= c ? left : b <= c ? up : upLeft;
      };
      const predicted = [0, left, up, Math.floor((left + up) / 2), paeth()][filter];
      return (value - predicted) & 255;
    });
    raw.push(Buffer.from([filter]), Buffer.from(encoded));
  });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    writeChunk('IHDR', header),
    writeChunk('IDAT', deflateSync(Buffer.concat(raw))),
    writeChunk('IEND', Buffer.alloc(0)),
  ]);
}

test('PNG: every filter of a scanline decodes back to the same pixels', () => {
  const rows = [0, 1, 2, 3, 4].map(row =>
    Uint8Array.from([10 * row, 20, 30, 255, 200, 100 + row, 50, 255, 7, 8, 9 + row, 255])
  );
  const image = decodePng(encodePng(rows, [0, 1, 2, 3, 4]));
  assert.equal(image.width, 3);
  assert.equal(image.height, 5);
  assert.deepEqual(
    [...image.pixels],
    rows.flatMap(row => [...row])
  );
});

test('text size: 24 px or 18.66 px bold is large and needs 3:1, the rest 4.5:1', () => {
  assert.equal(findRequiredContrast(16, 400), 4.5);
  assert.equal(findRequiredContrast(24, 400), 3);
  assert.equal(findRequiredContrast(19, 700), 3);
  assert.equal(findRequiredContrast(19, 600), 4.5);
});

test('layers: a 70% white glass card over black reads as a light grey', () => {
  const glass = { red: 255, green: 255, blue: 255, alpha: 0.7 };
  assert.equal(formatColour(layColours([glass], BLACK)), '#b3b3b3');
  assert.equal(formatColour(layColours([], WHITE)), '#ffffff');
});

test('contrast: against a picture the worse end counts, stray pixels aside', () => {
  const dark = [0, 0, 0, 255];
  const light = [255, 255, 255, 255];
  const halves = Uint8ClampedArray.from([...Array(50).fill(dark), ...Array(50).fill(light)].flat());
  const range = findLuminanceRange({ width: 100, height: 1, pixels: halves });
  assert.equal(range.darkest, 0);
  assert.equal(range.lightest, 1);
  assert.equal(measureTextContrast(WHITE, range), 1);
  const mostlyDark = Uint8ClampedArray.from([...Array(99).fill(dark), light].flat());
  assert.equal(findLuminanceRange({ width: 100, height: 1, pixels: mostlyDark }).lightest, 0);
  assert.equal(measureTextContrast(WHITE, { colour: BLACK }), 21);
  assert.equal(measureLuminance(WHITE), 1);
});

test('a mockup answered with the app or an error is not photographed (run-8: every mockup was the app’s 404)', () => {
  assert.equal(
    describeServedPage({ path: '/mockups/login.html', status: 200, appServed: false }),
    null
  );
  assert.equal(describeServedPage({ path: '/hotels', status: 200, appServed: true }), null);
  assert.match(
    describeServedPage({ path: '/mockups/login.html', status: 200, appServed: true }),
    /served the app, not \/mockups\/login\.html/
  );
  assert.match(
    describeServedPage({ path: '/mockups/auth.css', status: 404, appServed: false }),
    /answered 404/
  );
});

test('a screen behind sign-in that sent the browser elsewhere is not the screen asked for (run-11, R-26)', () => {
  const base = 'http://localhost:4200';
  assert.equal(isRequestedPage(`${base}/profile`, `${base}/profile/`), true);
  assert.equal(isRequestedPage(`${base}/hotels?city=Lviv`, `${base}/hotels#top`), true);
  assert.equal(isRequestedPage(`${base}/`, `${base}/`), true);
  assert.equal(isRequestedPage(`${base}/profile`, `${base}/login?returnUrl=%2Fprofile`), false);
  assert.equal(isRequestedPage(`${base}/admin/users`, `${base}/reception`), false);
});

test('the role sessions are the <role>.json states QA saved, in a stable order', () => {
  assert.deepEqual(
    listRoleSessions('/qa/.auth', ['receptionist.json', 'notes.txt', 'admin.json', '.gitkeep']),
    [
      { role: 'admin', file: '/qa/.auth/admin.json' },
      { role: 'receptionist', file: '/qa/.auth/receptionist.json' },
    ]
  );
  assert.deepEqual(listRoleSessions('/qa/.auth', []), []);
});

test('a redirect names where the browser went and who was tried', () => {
  const landed = 'http://localhost:4200/login?returnUrl=%2Fprofile';
  assert.match(
    describeRedirect({ path: '/profile', landed, roles: [] }),
    /^\/profile opened \/login instead: the screen needs a signed-in role, and QA saved no role session/
  );
  assert.equal(
    describeRedirect({ path: '/admin', landed, roles: ['customer', 'receptionist'] }),
    '/admin opened /login instead, for a visitor and for each role signed in (customer, receptionist)'
  );
});
