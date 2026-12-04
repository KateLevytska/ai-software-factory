import { findFontOption, type BrandFontOption, type BrandFonts } from '@contracts';

/**
 * The fonts as CSS `font-family` values: each family's stack from the Factory's list, the value as
 * it is when the list has no such family. The card draws with the stacks the product will have.
 */
export const toFontStacks = (
  fonts: BrandFonts,
  options: readonly BrandFontOption[]
): BrandFonts => ({
  heading: findFontOption(options, fonts.heading)?.stack ?? fonts.heading,
  body: findFontOption(options, fonts.body)?.stack ?? fonts.body,
});
