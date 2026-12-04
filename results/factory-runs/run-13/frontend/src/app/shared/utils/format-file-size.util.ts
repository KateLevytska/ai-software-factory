import {
  BYTES_PER_KILOBYTE,
  BYTES_PER_MEGABYTE,
  FILE_SIZE_TEXT,
} from '../models/file-size.constants';

const MEGABYTE_FRACTION_DIGITS = 1;

/** A file's size in words of the locale: «184 КБ» below a megabyte, «1,5 МБ» from it. */
export function formatFileSize(bytes: number, locale: string): string {
  if (bytes < BYTES_PER_MEGABYTE) {
    return `${Math.round(bytes / BYTES_PER_KILOBYTE)} ${FILE_SIZE_TEXT.kilobytes}`;
  }
  const megabytes = new Intl.NumberFormat(locale, {
    maximumFractionDigits: MEGABYTE_FRACTION_DIGITS,
  }).format(bytes / BYTES_PER_MEGABYTE);
  return `${megabytes} ${FILE_SIZE_TEXT.megabytes}`;
}
