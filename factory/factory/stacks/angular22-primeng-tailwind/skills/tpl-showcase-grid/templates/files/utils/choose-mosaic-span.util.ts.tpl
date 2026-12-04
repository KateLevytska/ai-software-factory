import { MosaicSpan } from '@shared/models/mosaic-span.enum';

/** Every four cards repeat the same rows: half and half, then narrow and wide. */
const MOSAIC_ROWS = [MosaicSpan.Half, MosaicSpan.Half, MosaicSpan.Narrow, MosaicSpan.Wide] as const;

/** The columns the card at this position takes in the mosaic. */
export function chooseMosaicSpan(index: number): MosaicSpan {
  return MOSAIC_ROWS[index % MOSAIC_ROWS.length] ?? MosaicSpan.Half;
}
