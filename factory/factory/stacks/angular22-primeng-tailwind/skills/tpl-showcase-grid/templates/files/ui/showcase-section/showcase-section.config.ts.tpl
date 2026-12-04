import { MosaicSpan } from '@shared/models/mosaic-span.enum';

/** The placeholders shown while the section loads: one mosaic of four cards. */
export const SHOWCASE_SECTION_CONFIG = {
  placeholderSpans: [MosaicSpan.Half, MosaicSpan.Half, MosaicSpan.Narrow, MosaicSpan.Wide],
} as const;
