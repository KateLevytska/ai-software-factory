/** How a photo is compressed before it is sent: `PRODUCT_CONFIG.photos` (DEF-IMG-01). */
export interface PhotoSettings {
  readonly outputFormat: string;
  readonly maxSidePx: number;
  readonly targetBytes: number;
  readonly quality: { readonly start: number; readonly floor: number; readonly step: number };
  readonly downscaleStep: number;
  readonly minScale: number;
}

/** One try of the compression: the encoder's quality and the share of the picture's pixels kept. */
export interface CompressionStep {
  readonly quality: number;
  readonly scale: number;
}
