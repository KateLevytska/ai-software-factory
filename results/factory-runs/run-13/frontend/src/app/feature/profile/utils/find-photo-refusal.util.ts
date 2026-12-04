import { PhotoRefusal } from '../models/photo-refusal.enum';

/** What the product accepts of a chosen photo: its types and its size in bytes (`PRODUCT_CONFIG.photos`, DEF-IMG-01). */
export interface PhotoLimits {
  readonly formats: readonly string[];
  readonly maxUploadBytes: number;
}

/**
 * Why a chosen file is refused before it is compressed or sent: another type first, then a size above
 * the limit (a file of exactly the limit is accepted). `null` when it may go on (AC-3).
 */
export function findPhotoRefusal(
  file: Pick<File, 'type' | 'size'>,
  limits: PhotoLimits
): PhotoRefusal | null {
  if (!limits.formats.includes(file.type)) return PhotoRefusal.WrongType;
  return file.size > limits.maxUploadBytes ? PhotoRefusal.TooLarge : null;
}
