// The product's look the owner chooses on the brand card (DEF-UI-04, DEF-DS-02…04): read where the
// values live — the Factory's `brand` defaults under the product's own — so the card shows what the
// product has now, and her choice is written back to product.variables.yaml at approval.
import {
  BrandCorners,
  BrandFieldLabels,
  type BrandLook,
} from '../../../../packages/contracts/src/index.ts';
import type { YamlValue } from '../quality/yaml-lite.ts';
import { loadVariables, resolveConfig } from './product-variables.ts';

type ValueMap = Readonly<Record<string, YamlValue>>;

const asMap = (value: YamlValue | undefined): ValueMap =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {};

/** A value of a closed list, or the list's first when the variables hold another. */
function pickMember<T extends string>(members: Record<string, T>, value: YamlValue | undefined): T {
  const known = Object.values(members);
  return known.find(member => member === value) ?? known[0]!;
}

/** The `brand` look of resolved variables. */
export function toBrandLook(brand: YamlValue | undefined): BrandLook {
  const values = asMap(brand);
  const blur = Number(values['backdropBlurPx']);
  return {
    corners: pickMember(BrandCorners, values['corners']),
    backdropBlurPx: Number.isFinite(blur) && blur >= 0 ? blur : 0,
    fieldLabels: pickMember(BrandFieldLabels, values['fieldLabels']),
  };
}

/** The product's look now: the Factory's defaults under product.variables.yaml of the repository. */
export function readBrandLook(options: {
  readonly factoryRoot: string;
  readonly domain: string;
  readonly repoRoot: string;
}): BrandLook {
  return toBrandLook(resolveConfig(loadVariables(options))['brand']);
}
