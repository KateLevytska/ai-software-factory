import { PHOTO_FORMAT_NAMES } from '../models/photo-format-names.constants';

/** The photo types in words of the locale, as a choice: «JPG, PNG або WebP». A type with no name of its own is told as it is. */
export function formatPhotoFormats(types: readonly string[], locale: string): string {
  const names = types.map(type => PHOTO_FORMAT_NAMES[type] ?? type);
  return new Intl.ListFormat(locale, { type: 'disjunction' }).format(names);
}
