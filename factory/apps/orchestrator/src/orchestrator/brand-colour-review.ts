// The product owner may pick any colour on the brand's approval card (DEF-UI-04). A pick that
// leaves a pair unreadable or leaves the palette's scheme is still the owner's decision: the
// designer keeps it and adapts the rest of the brand around it, then the brand comes back for
// approval (run-6: the owner asked that a colour choice is explained, not silently taken).
import {
  checkDangerDistinction,
  checkHarmony,
  checkSurfaceContrast,
} from '../../../../packages/contracts/src/colour.ts';
import type { Brand } from '../runtime/provider.ts';

/** The colours the owner changed, by name, lower case, without the ones left as proposed. */
function listChangedColours(
  proposed: Readonly<Record<string, string>>,
  changes: Readonly<Record<string, string>>
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(changes)
      .map(([name, value]) => [name, value.toLowerCase()] as const)
      .filter(([name, value]) => proposed[name]?.toLowerCase() !== value)
  );
}

/** What the owner's colours break, one line each; empty when every pick fits. */
export function listOwnerColourConflicts(
  brand: Brand,
  changes: Readonly<Record<string, string>>
): string[] {
  const changed = listChangedColours(brand.palette, changes);
  const names = new Set(Object.keys(changed));
  if (!names.size) return [];
  const palette = { ...brand.palette, ...changed };
  const contrast = checkSurfaceContrast(palette, brand.surfaces ?? [])
    .filter(finding => finding.colours.some(name => names.has(name)))
    .map(
      finding =>
        `contrast: ${finding.role} ${finding.foreground} on ${finding.surface} (${finding.theme}, ${finding.background}) is ${finding.ratio}:1, needs ${finding.required}:1`
    );
  const harmony = brand.harmony
    ? checkHarmony(palette, brand.harmony)
        .filter(finding => names.has(finding.colour))
        .map(
          finding =>
            `harmony: ${finding.colour} ${finding.value} is ${finding.hueOffset}° off the ${finding.scheme} scheme of primary`
        )
    : [];
  const danger = checkDangerDistinction(palette)
    .filter(finding => names.has(finding.colour) || names.has('danger'))
    .map(
      finding =>
        `danger: ${finding.colour} ${finding.value} is ${finding.hueDistance}° from danger ${finding.danger}, so it reads as a warning`
    );
  return [...contrast, ...harmony, ...danger];
}

/** The correction the designer gets when the owner keeps colours that break the brand's rules. */
export function describeOwnerColourAdaptation(
  brand: Brand,
  changes: Readonly<Record<string, string>>
): string | null {
  const conflicts = listOwnerColourConflicts(brand, changes);
  if (!conflicts.length) return null;
  const kept = Object.entries(listChangedColours(brand.palette, changes)).map(
    ([name, value]) => `- ${name} ${value}`
  );
  return [
    'The product owner saw why these colours do not fit and keeps them (binding decisions):',
    ...kept,
    'With them the brand breaks its own rules:',
    ...conflicts.map(conflict => `- ${conflict}`),
    'Keep the owner’s colours exactly. Adapt the rest of the brand around them so every pair passes: the other colours, the surfaces’ backgrounds, which colour each role uses; a colour that must leave the scheme gets an exception with its reason (owner-logo when it is the owner’s pick).',
    'In docs/brand/brand.md, say by role names, never a colour value, what you changed because of the owner’s colours and what stays a compromise. The brand comes back to the owner for approval.',
  ].join('\n');
}
