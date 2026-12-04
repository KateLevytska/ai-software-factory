// The product's name has one home, product.variables.yaml → identity.name in the product repository
// (the brand card renames it there): the console and the agents' prompts read it from there.
import type { YamlValue } from '../quality/yaml-lite.ts';
import { loadVariables } from '../variables/product-variables.ts';

const asMap = (value: YamlValue | undefined): Readonly<Record<string, YamlValue>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {};

/** identity.name of the product's own variables; undefined while the repository has none. */
export function readProductName(options: {
  readonly factoryRoot: string;
  readonly domain: string;
  readonly repoRoot: string;
}): string | undefined {
  const name = asMap(asMap(loadVariables(options).product)['identity'])['name'];
  return typeof name === 'string' && name.trim() ? name.trim() : undefined;
}
