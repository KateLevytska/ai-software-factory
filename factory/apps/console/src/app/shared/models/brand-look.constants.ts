import { BrandCorners, BrandFieldLabels } from '@contracts';

/** Texts of the look on the brand card (DEF-UI-04). */
export const BRAND_LOOK_TEXT = {
  title: 'Look',
  hint: 'How the whole product looks: you can change it now; it applies to every screen.',
  cornersLabel: 'Corners',
  corners: { [BrandCorners.Rounded]: 'Rounded', [BrandCorners.Square]: 'Square' },
  labelsLabel: 'Labels of the fields',
  fieldLabels: {
    [BrandFieldLabels.Visible]: 'Shown',
    [BrandFieldLabels.Hidden]: 'Hidden (the placeholder names each field)',
  },
  blurLabel: 'Blur of the background photos',
  blurValue: (px: number) => (px ? `${px} px` : 'none'),
} as const;

/** The blur she may choose, in px: none to a soft blur that still shows the photo. */
export const BRAND_LOOK_BLUR = { min: 0, max: 4, step: 1 } as const;
