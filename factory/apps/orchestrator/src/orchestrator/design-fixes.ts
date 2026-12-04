// A design review names what the frontend built wrong, and also what the approved design itself
// gets wrong — a colour of the brand, the logo, a template, a state the mockup lacks. Those are
// the designer's to fix (run-11: F-01 got the brand's old logo colour back three times and blocked):
// the finding's file says whose it is, and the frontend task waits for the designer's fix.
import { ApprovalGate } from '../../../../packages/contracts/src/index.ts';
import type { ReviewFinding } from '../runtime/provider.ts';

/** What a fix of the design asks of the designer: the kind of task, its gate and the request. */
export interface DesignFix {
  readonly kind: string;
  readonly gate: ApprovalGate;
  /** `{task}` is the frontend task, `{findings}` what the review found. */
  readonly ask: string;
}

/**
 * How a brand change ends: the designer reports the whole brand, from the approved one, and the
 * Factory writes it into product.variables.yaml at the approval and generates the theme from it
 * (the theme's files are never the designer's: a hand edit is overwritten).
 */
export const BRAND_CHANGE_REPORT =
  'Start from the approved brand (product.variables.yaml → identity.name and brand, the variants the owner chose included) and report it whole in brand with the change; at the approval the Factory writes it there and generates the theme from it.';

const BRAND_FIX: DesignFix = {
  kind: 'Brand change',
  gate: ApprovalGate.Brand,
  ask: `was built as the approved brand, and its design review found the defect in the brand itself: {findings}. Change the brand so it does not. ${BRAND_CHANGE_REPORT}`,
};

const SYSTEM_FIX: DesignFix = {
  kind: 'Design system',
  gate: ApprovalGate.ScreenDesign,
  ask: 'was built as the approved design system, and its design review found the defect in the design system itself: {findings}. Fix the templates of components.html and components.md; a design system build task carries the change over to the shared components, then {task} uses them.',
};

const SCREEN_FIX: DesignFix = {
  kind: 'Screen design',
  gate: ApprovalGate.ScreenDesign,
  ask: 'was built as the approved mockup, and its design review found the defect in the mockup itself: {findings}. Fix the mockup and its description; {task} carries the change over.',
};

/**
 * The approved design's folders, and the brand values' home: a design review's finding on one goes
 * to the designer.
 */
export const DESIGN_FOLDERS: readonly string[] = [
  'product.variables.yaml',
  'docs/brand',
  'docs/design',
  'frontend/public/brand',
  'frontend/public/mockups',
];

/** The design's own files, each with the fix it takes; the first match wins. */
const DESIGN_FILES: readonly (readonly [RegExp, DesignFix])[] = [
  // The brand's values live in product.variables.yaml → brand: a finding on one is a brand change.
  [/^(?:product\.variables\.yaml$|docs\/brand\/|frontend\/public\/brand\/)/, BRAND_FIX],
  [/^(?:frontend\/public\/mockups\/components\.html|docs\/design\/components\.md)$/, SYSTEM_FIX],
  [/^(?:frontend\/public\/mockups|docs\/design)\//, SCREEN_FIX],
];

/** The fix of the design system: its shared components are ported again, not by a screen's task. */
export const isSystemFix = (fix: DesignFix): boolean => fix === SYSTEM_FIX;

/** The fix a finding on this file asks of the designer; null for the frontend's own files. */
export const findDesignFix = (file: string): DesignFix | null =>
  DESIGN_FILES.find(([pattern]) => pattern.test(file))?.[1] ?? null;

/** The findings that lie in the design itself, by the fix they ask for. */
export function groupDesignFindings(
  findings: readonly ReviewFinding[]
): Map<DesignFix, ReviewFinding[]> {
  const groups = new Map<DesignFix, ReviewFinding[]>();
  for (const finding of findings) {
    const fix = findDesignFix(finding.file);
    if (fix) groups.set(fix, [...(groups.get(fix) ?? []), finding]);
  }
  return groups;
}
