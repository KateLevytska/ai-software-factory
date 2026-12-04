import { FontCategory, FontRole, type BrandFontChoice, type BrandFonts } from '@contracts';
import { BRAND_TEXT } from '@shared/models/brand.constants';

/** Texts of the brand's fonts on the brand card (DEF-DS-08). */
export const BRAND_FONTS_TEXT = {
  title: BRAND_TEXT.fonts,
  hint: 'The fonts of the whole product, from the Factory’s list of Google Fonts. Each name is shown in its own font.',
  roles: {
    [FontRole.Heading]: 'Heading font',
    [FontRole.Body]: 'Body font',
  } satisfies Record<FontRole, string>,
  categories: {
    [FontCategory.SansSerif]: 'Sans-serif',
    [FontCategory.Serif]: 'Serif',
    [FontCategory.Display]: 'Display',
  } satisfies Record<FontCategory, string>,
  placeholder: 'Choose a font',
  sample: 'How the fonts read',
  /** The sample in the product's language: every letter of the Ukrainian alphabet in the text. */
  sampleHeading: 'Знайдіть номер на свої дати',
  sampleText:
    'Чуєш їх, доцю, га? Кумедна ж ти, прощайся без ґольфів! Скасування безкоштовне до дня заїзду.',
} as const;

/** The id of a font's select, by its role: `brand-font-heading`; its label's id ends in the suffix. */
export const FONT_FIELD_ID = 'brand-font-';
export const FONT_LABEL_SUFFIX = '-label';

/**
 * What the picker holds until the card gives it the brand's fonts and the Factory's list: the form
 * is built in the constructor, before any input is set (NG0950 with required inputs).
 */
export const NO_BRAND_FONTS: BrandFonts = { heading: '', body: '' };
export const NO_FONT_CHOICE: BrandFontChoice = { options: [], stylesheet: '' };
