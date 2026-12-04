import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(new URL('../sandbox/package.json', import.meta.url));
const { ESLint } = require('eslint');
const semantic = require('../sandbox/eslint-rules.cjs');

for (const layer of ['sandbox', 'apps/console']) {
  const eslint = new ESLint({ cwd: resolve(root, layer) });
  const lint = async template =>
    (await eslint.lintText(template, { filePath: 'src/app/semantic-proof.html' }))[0].messages;
  test(`${layer}: semantic HTML, bindings and decorative images pass`, async () => {
    const cases = [
      '<h1>Booking</h1><h2>{{ text.section }}</h2>',
      '<h2><ng-content /></h2>',
      '<img alt="" ngSrc="decorative.svg" width="24" height="24" />',
      '<img [alt]="text.room" [ngSrc]="photo" width="320" height="200" />',
      '<button type="button">Save</button>',
      '<button type="submit">Submit</button>',
      '<a href="/rooms">Rooms</a>',
      '<a [href]="externalUrl">Details</a>',
      '<a [routerLink]="route">Rooms</a>',
      '<a routerLink="/rooms">Rooms</a>',
      '<a [attr.href]="externalUrl">Details</a>',
      '<h2 [textContent]="title"></h2>',
    ];
    for (const template of cases) assert.deepEqual(await lint(template), [], template);
  });
  test(`${layer}: missing alt, button type, link target and non-semantic headings fail`, async () => {
    const cases = [
      ['<img ngSrc="room.jpg" width="320" height="200" />', 'factory-html/image-alt'],
      [
        '<img aria-label="Room" ngSrc="room.jpg" width="320" height="200" />',
        'factory-html/image-alt',
      ],
      ['<button>Save</button>', '@angular-eslint/template/button-has-type'],
      ['<a>Rooms</a>', 'factory-html/anchor-target'],
      ['<span role="heading" aria-level="1">Booking</span>', 'factory-html/native-heading'],
      ['<div role="heading" aria-level="2">Details</div>', 'factory-html/native-heading'],
      [
        '<span [attr.role]="\'heading\'" aria-level="2">Details</span>',
        'factory-html/native-heading',
      ],
      ['<h2></h2>', 'factory-html/heading-content'],
      ['<h2>   </h2>', 'factory-html/heading-content'],
      ['<div (click)="save()">Save</div>', '@angular-eslint/template/click-events-have-key-events'],
    ];
    for (const [template, rule] of cases)
      assert.ok(
        (await lint(template)).some(message => message.ruleId === rule),
        `${rule}: ${template}`
      );
  });
}

test('the console uses the same semantic HTML rules as the stack sandbox', () => {
  const consoleRequire = createRequire(new URL('../apps/console/package.json', import.meta.url));
  const consoleRules = consoleRequire('./eslint-rules.cjs');
  assert.deepEqual(Object.keys(consoleRules.rules), Object.keys(semantic.rules));
  assert.equal(
    readFileSync(resolve(root, 'sandbox/eslint-rules.cjs'), 'utf8'),
    readFileSync(resolve(root, 'apps/console/eslint-rules.cjs'), 'utf8')
  );
});
