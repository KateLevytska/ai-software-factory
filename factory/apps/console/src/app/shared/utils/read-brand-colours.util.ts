import type { BrandColourViewModel } from '@shared/models/approval.model';
import { BRAND_COLOUR_LABELS } from '@shared/models/brand.constants';

/** #abc → #aabbcc, lower case: the form a colour input and a decision use. */
export function expandHex(colour: string): string {
  const hex = colour.trim().toLowerCase();
  return /^#[0-9a-f]{3}$/.test(hex)
    ? `#${[...hex.slice(1)].map(text => text + text).join('')}`
    : hex;
}

/** The designer's palette with the person's changes, in the designer's order. */
export function readBrandColours(
  proposed: Readonly<Record<string, string>>,
  changes: Readonly<Record<string, string>>
): BrandColourViewModel[] {
  return Object.entries(proposed).map(([name, value]) => {
    const original = expandHex(value);
    const current = expandHex(changes[name] ?? original);
    const label = BRAND_COLOUR_LABELS[name] ?? name;
    return { name, label, proposed: original, value: current, changed: current !== original };
  });
}
