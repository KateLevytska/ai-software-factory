import { describe, it, expect } from 'vitest';
import type { PhotoRules } from '@contracts';
import { describeFileLimits, formatBytes } from './describe-file-limits.util';

const RULES: PhotoRules = {
  formats: ['image/jpeg', 'image/png', 'image/webp'],
  maxUploadBytes: 2_097_152,
  outputFormat: 'image/webp',
  targetBytes: 204_800,
  quality: { start: 1, floor: 0.75, step: 0.05 },
  maxSidePx: 1920,
  downscaleStep: 0.85,
  minScale: 0.1,
};

describe('describeFileLimits', () => {
  it('names the limits of the photo rules, not numbers of its own', () => {
    const limits = describeFileLimits(RULES);
    expect(limits.upload).toContain('up to 2 MB');
    expect(limits.photos).toContain('WEBP of up to 200 KB');
    expect(limits.photoTypes).toBe('image/jpeg,image/png,image/webp');
  });

  it('without rules it promises no limit and takes any image', () => {
    const limits = describeFileLimits(null);
    expect(limits.upload).not.toContain('up to');
    expect(limits.photos).toBe('');
    expect(limits.photoTypes).toBe('image/*');
  });

  it('reads bytes as a person does', () => {
    expect(formatBytes(204_800)).toBe('200 KB');
    expect(formatBytes(2_097_152)).toBe('2 MB');
  });
});
