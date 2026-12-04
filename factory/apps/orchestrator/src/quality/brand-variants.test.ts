// The brand card's prompts (run-8 BUG-38): three variants of one item, each something the card
// can show and the product can use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GateOutcome } from '../../../../packages/contracts/src/index.ts';
import { checkBrandVariants } from './consistency-gates.ts';
import { validate, type Schema } from './json-schema.ts';

const FOLDER = 'frontend/public/brand/variants/logo';

function withRoot(check: (root: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), 'brand-variants-'));
  mkdirSync(join(root, FOLDER), { recursive: true });
  writeFileSync(join(root, FOLDER, 'v1.svg'), '<svg viewBox="0 0 10 10"></svg>');
  writeFileSync(join(root, FOLDER, 'v2.svg'), 'not a picture');
  try {
    check(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const messagesOf = (verdict: ReturnType<typeof checkBrandVariants>): string =>
  verdict.findings?.map(finding => finding['message']).join('\n') ?? '';

test('brand-variants: three icons, colours or SVG files of the asked item pass', () => {
  withRoot(root => {
    const icons = checkBrandVariants(
      {
        brandVariants: {
          item: 'icon:search',
          variants: [
            { id: 'v1', primeIcon: 'search' },
            { id: 'v2', primeIcon: 'search-plus' },
            { id: 'v3', file: `${FOLDER}/v1.svg` },
          ],
        },
      },
      root
    );
    assert.equal(icons.outcome, GateOutcome.Pass, messagesOf(icons));
    const colours = checkBrandVariants(
      {
        brandVariants: {
          item: 'colour:primary',
          variants: [
            { id: 'v1', colour: '#5b3df5' },
            { id: 'v2', colour: '#123' },
            { id: 'v3', colour: '#0a7c66' },
          ],
        },
      },
      root
    );
    assert.equal(colours.outcome, GateOutcome.Pass, messagesOf(colours));
  });
});

test('brand-variants: not three, a photo, a missing or broken file, a colour by name fail', () => {
  withRoot(root => {
    const text = messagesOf(
      checkBrandVariants(
        {
          brandVariants: {
            item: 'logo',
            variants: [
              { id: 'v1', file: `${FOLDER}/v2.svg` },
              { id: 'v1', file: `${FOLDER}/v9.svg` },
            ],
          },
        },
        root
      )
    );
    assert.match(text, /3 variants with their own ids, found 2/);
    assert.match(text, /v2\.svg is not an SVG document/);
    assert.match(text, /v9\.svg does not exist/);
    const photo = messagesOf(
      checkBrandVariants({ brandVariants: { item: 'hero-background', variants: [] } }, root)
    );
    assert.match(photo, /"hero-background" is not an item of the brand card/);
    const named = messagesOf(
      checkBrandVariants(
        {
          brandVariants: {
            item: 'colour:primary',
            variants: [
              { id: 'v1', colour: 'red' },
              { id: 'v2', colour: '#123456' },
              { id: 'v3', colour: '#654321' },
            ],
          },
        },
        root
      )
    );
    assert.match(named, /colour:primary variant v1: a colour is a hex value/);
    assert.equal(checkBrandVariants({}, root).outcome, GateOutcome.Fail);
  });
});

test('the designer’s schema takes a variants run that reports brandVariants and no brand (run-9: every run failed on /brand)', () => {
  const file = join(
    dirname(fileURLToPath(import.meta.url)),
    '../../../../factory/core/agents/designer/io-contract.json'
  );
  const contract = JSON.parse(readFileSync(file, 'utf8')) as { output: Schema };
  const result = {
    taskId: 'D-01',
    runId: 'R-D-01-variants',
    status: 'completed',
    changedFiles: [],
    acTrace: [],
    selfCheck: [],
    brandVariants: {
      item: 'logo',
      variants: [
        {
          id: 'v1',
          file: 'frontend/public/brand/variants/logo/v1.svg',
          favicon: 'frontend/public/brand/variants/favicon/v1.svg',
          palette: { primary: '#c8102e', accent: '#232323' },
          name: 'PickMe',
        },
        { id: 'v2', file: 'frontend/public/brand/variants/logo/v2.svg', name: 'PickMe' },
        { id: 'v3', file: 'frontend/public/brand/variants/logo/v3.svg', name: 'PickMe' },
      ],
    },
  };
  assert.deepEqual(
    validate(result, contract.output, contract).map(error => `${error.path} ${error.message}`),
    []
  );
  const { brandVariants: _drawn, ...nothing } = result;
  assert.ok(
    validate(nothing, contract.output, contract).some(error =>
      /brand/.test(error.path + error.message)
    ),
    'a run with neither still needs its brand'
  );
});
