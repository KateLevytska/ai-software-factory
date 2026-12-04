// The generated block passes the product's Prettier as it is (the template run's prettier --check).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { printDeclaration } from './css-printer.ts';

test('a declaration that fits stays on its line', () => {
  const line = '  --color-text: #232323;';
  assert.equal(printDeclaration(line), line);
});

test('a long call breaks its arguments one per line, as Prettier prints it', () => {
  assert.equal(
    printDeclaration(
      '  --p-button-primary-active-border-color: color-mix(in oklab, var(--color-primary-hover) 80%, black);'
    ),
    [
      '  --p-button-primary-active-border-color: color-mix(',
      '    in oklab,',
      '    var(--color-primary-hover) 80%,',
      '    black',
      '  );',
    ].join('\n')
  );
});
