// The product's start values have one home: factory/projects/<id>/product.variables.yaml (the seed).
// init-workspace copies it into the product repository and adds the stack's selector prefix, which
// lives in project.yaml (frontend.prefix) because the lint and the mockup checks read it there.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SEED_FILE = 'product.variables.yaml';
const SEED_COMMENT = /^(?:#.*\n)+/;
const IDENTITY = /^identity:\n/m;
const PRODUCT_HEADER = `# The product's own variables (level 3 of 3, over the domain's defaults). Written by the Factory
# at a gate (brand, specification) or by a fix agreed with the owner — never by an agent.
`;

/**
 * The product repository's product.variables.yaml: the project's seed under the product's header,
 * with identity.prefix. Throws when the seed is missing or has no identity block.
 */
export function buildProductVariables(projectDir, prefix) {
  const file = join(projectDir, SEED_FILE);
  if (!existsSync(file))
    throw new Error(`${file} is missing: the product's start values live there.`);
  const seed = readFileSync(file, 'utf8');
  if (!IDENTITY.test(seed))
    throw new Error(`${file} has no identity: the product's name lives there.`);
  return (
    PRODUCT_HEADER +
    seed.replace(SEED_COMMENT, '').replace(IDENTITY, `identity:\n  prefix: ${prefix}\n`)
  );
}
