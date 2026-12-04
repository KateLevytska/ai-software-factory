/** The units a file's size is told in (kilobytes of 1024 bytes, megabytes of 1024 kilobytes). */
export const BYTES_PER_KILOBYTE = 1024;
export const BYTES_PER_MEGABYTE = BYTES_PER_KILOBYTE * BYTES_PER_KILOBYTE;

/** The words of a file's size (FE-TEXT-01), in the language of `identity.locale`. */
export const FILE_SIZE_TEXT = {
  kilobytes: 'КБ',
  megabytes: 'МБ',
} as const;
