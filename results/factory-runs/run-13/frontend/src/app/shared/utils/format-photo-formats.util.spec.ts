import { describe, it, expect } from 'vitest';
import { formatPhotoFormats } from './format-photo-formats.util';

describe('formatPhotoFormats', () => {
  it('F-12 AC-1: names the types a person knows and joins them as a choice in the locale', () => {
    const types = ['image/jpeg', 'image/png', 'image/webp'];

    expect(formatPhotoFormats(types, 'uk-UA')).toBe('JPG, PNG або WebP');
    expect(formatPhotoFormats(types, 'en-US')).toBe('JPG, PNG, or WebP');
  });

  it('F-12 AC-1: follows the list it is given, and tells a type it has no name for as it is', () => {
    expect(formatPhotoFormats(['image/png'], 'uk-UA')).toBe('PNG');
    expect(formatPhotoFormats(['image/png', 'image/avif'], 'uk-UA')).toBe('PNG або image/avif');
  });
});
