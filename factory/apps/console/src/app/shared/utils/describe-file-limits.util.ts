import type { PhotoRules } from '@contracts';
import { ANY_IMAGE, BRAND_TEXT } from '@shared/models/brand.constants';
import { BYTES_PER_KIB, BYTES_PER_MIB } from '@shared/models/units.constants';

/** What the brand card says of the files a person may choose, from the photo rules (DEF-IMG-01). */
export interface FileLimits {
  /** The hint under the files, and the message when one is too large. */
  readonly upload: string;
  /** How her photos are compressed; empty without rules. */
  readonly photos: string;
  /** What the photo pickers take. */
  readonly photoTypes: string;
}

/** Bytes as a person reads them: 2 MB, 200 KB. */
export function formatBytes(bytes: number): string {
  return bytes >= BYTES_PER_MIB
    ? `${Math.round(bytes / BYTES_PER_MIB)} MB`
    : `${Math.round(bytes / BYTES_PER_KIB)} KB`;
}

/** `image/webp` → `WEBP`. */
const describeFormat = (type: string): string => (type.split('/').pop() ?? type).toUpperCase();

export function describeFileLimits(rules: PhotoRules | null): FileLimits {
  if (!rules) return { upload: BRAND_TEXT.uploadHint(''), photos: '', photoTypes: ANY_IMAGE };
  return {
    upload: BRAND_TEXT.uploadHint(formatBytes(rules.maxUploadBytes)),
    photos: BRAND_TEXT.photosHint(
      describeFormat(rules.outputFormat),
      formatBytes(rules.targetBytes)
    ),
    photoTypes: rules.formats.join(','),
  };
}
