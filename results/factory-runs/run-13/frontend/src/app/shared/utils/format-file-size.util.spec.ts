import { describe, it, expect } from 'vitest';
import { formatFileSize } from './format-file-size.util';

describe('formatFileSize', () => {
  it('F-12 AC-3: tells a size below a megabyte in whole kilobytes', () => {
    expect(formatFileSize(184 * 1024, 'uk-UA')).toBe('184 КБ');
    expect(formatFileSize(0, 'uk-UA')).toBe('0 КБ');
  });

  it('F-12 AC-3: tells a size from a megabyte in megabytes with one decimal, in the locale', () => {
    expect(formatFileSize(2 * 1024 * 1024, 'uk-UA')).toBe('2 МБ');
    expect(formatFileSize(1.5 * 1024 * 1024, 'uk-UA')).toBe('1,5 МБ');
    expect(formatFileSize(1.5 * 1024 * 1024, 'en-US')).toBe('1.5 МБ');
  });
});
