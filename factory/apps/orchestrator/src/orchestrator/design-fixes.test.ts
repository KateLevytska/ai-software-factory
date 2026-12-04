import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApprovalGate } from '../../../../packages/contracts/src/index.ts';
import { FindingSeverity } from '../runtime/agent-values.ts';
import { BRAND_CHANGE_REPORT, findDesignFix, groupDesignFindings } from './design-fixes.ts';

test("a finding's file says whose it is: the brand, the design system, a mockup or the frontend (run-11, N-01)", () => {
  const kindOf = (file: string): string | undefined => findDesignFix(file)?.kind;
  assert.equal(kindOf('docs/brand/brand.md'), 'Brand change');
  assert.equal(kindOf('frontend/public/brand/logo.svg'), 'Brand change');
  assert.equal(kindOf('product.variables.yaml'), 'Brand change', 'the brand values’ home (run-12)');
  assert.equal(findDesignFix('docs/product.variables.yaml'), null);
  assert.equal(kindOf('frontend/public/mockups/components.html'), 'Design system');
  assert.equal(kindOf('docs/design/components.md'), 'Design system');
  assert.equal(kindOf('frontend/public/mockups/hotels.html'), 'Screen design');
  assert.equal(kindOf('docs/design/screens/hotels.md'), 'Screen design');
  assert.equal(findDesignFix('frontend/src/app/feature/hotels/hotels-page.html'), null);
  assert.equal(
    findDesignFix('frontend/public/mockups/hotels.html')?.gate,
    ApprovalGate.ScreenDesign
  );
});

test('a brand change reports the whole brand at the gate brand: its approval writes it, the Factory generates the theme', () => {
  const fix = findDesignFix('product.variables.yaml');
  assert.equal(fix?.gate, ApprovalGate.Brand, 'its approval records the brand like the brand task');
  assert.ok(fix?.ask.includes(BRAND_CHANGE_REPORT), 'from the approved brand, reported whole');
  assert.doesNotMatch(fix?.ask ?? '', /theme values|styles\.css/, 'never the theme by hand');
});

test('the findings of the design are grouped by the fix they ask for; the frontend keeps its own', () => {
  const finding = (file: string) => ({
    severity: FindingSeverity.Major,
    file,
    rule: 'DESIGN-CONTRAST',
    message: 'reads at 2.4:1',
  });
  const groups = groupDesignFindings([
    finding('docs/brand/brand.md'),
    finding('frontend/src/app/feature/hotels/hotels-page.html'),
    finding('frontend/public/brand/logo.svg'),
    finding('frontend/public/mockups/hotels.html'),
  ]);
  assert.deepEqual(
    [...groups].map(([fix, findings]) => [fix.kind, findings.map(found => found.file)]),
    [
      ['Brand change', ['docs/brand/brand.md', 'frontend/public/brand/logo.svg']],
      ['Screen design', ['frontend/public/mockups/hotels.html']],
    ]
  );
});
