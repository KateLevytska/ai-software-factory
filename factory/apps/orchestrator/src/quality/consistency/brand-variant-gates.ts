// designer, kind Brand variants (run-8 BUG-38): three variants of the one item the owner asked
// about, each something the brand card can show and the product can use — an SVG document, a
// PrimeIcon of the stack's set, or a hex colour.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BRAND_VARIANT_ITEM } from '../../../../../packages/contracts/src/index.ts';
import type { BrandVariant } from '../../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../../runtime/provider.ts';
import { failProblems, judgeProblems, type GateVerdict } from '../gates/verdict.ts';

const VARIANTS_PER_ITEM = 3;
const VARIANTS_FOLDER = 'frontend/public/brand/variants/';
const SVG_DOCUMENT = /<svg[\s>]/i;
const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const PRIME_ICON_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** What a variant of the item must be: a file for the logo and favicon, an icon, a colour. */
function checkVariant(item: string, variant: BrandVariant, root: string): string[] {
  const where = `${item} variant ${variant.id}`;
  if (item.startsWith('colour:'))
    return HEX_COLOUR.test(variant.colour ?? '')
      ? []
      : [`${where}: a colour is a hex value (#5b3df5)`];
  if (item.startsWith('icon:') && variant.primeIcon)
    return PRIME_ICON_NAME.test(variant.primeIcon)
      ? []
      : [`${where}: "${variant.primeIcon}" is not a PrimeIcons name`];
  return checkSvgFile(where, variant.file, root);
}

function checkSvgFile(where: string, file: string | undefined, root: string): string[] {
  if (!file?.startsWith(VARIANTS_FOLDER)) return [`${where}: an SVG under ${VARIANTS_FOLDER}`];
  const path = join(root, file);
  if (!existsSync(path)) return [`${where}: ${file} does not exist`];
  return SVG_DOCUMENT.test(readFileSync(path, 'utf8'))
    ? []
    : [`${where}: ${file} is not an SVG document`];
}

export function checkBrandVariants(
  result: Pick<AgentResult, 'brandVariants'>,
  root: string | null
): GateVerdict {
  const drawn = result.brandVariants;
  if (!drawn) return failProblems(['the result has no brandVariants']);
  const ids = new Set(drawn.variants.map(variant => variant.id));
  const problems = [
    ...(BRAND_VARIANT_ITEM.test(drawn.item)
      ? []
      : [`"${drawn.item}" is not an item of the brand card`]),
    ...(drawn.variants.length === VARIANTS_PER_ITEM && ids.size === VARIANTS_PER_ITEM
      ? []
      : [`${VARIANTS_PER_ITEM} variants with their own ids, found ${drawn.variants.length}`]),
    ...(root ? drawn.variants.flatMap(variant => checkVariant(drawn.item, variant, root)) : []),
  ];
  return judgeProblems(problems, () => `${VARIANTS_PER_ITEM} variants of ${drawn.item}`);
}
