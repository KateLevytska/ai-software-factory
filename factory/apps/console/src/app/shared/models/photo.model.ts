import type { PhotoRules } from '@contracts';

/** What the compression reads of the photo rules (`PRODUCT_CONFIG.photos` in a product, DEF-IMG-01). */
export type PhotoSettings = Omit<PhotoRules, 'formats' | 'maxUploadBytes'>;

/** One try of the compression: the encoder's quality and the share of the picture's pixels kept. */
export interface CompressionStep {
  readonly quality: number;
  readonly scale: number;
}
