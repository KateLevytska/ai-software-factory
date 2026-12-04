import { describe, it, expect } from 'vitest';
import { PhotoRefusal } from '../models/photo-refusal.enum';
import { findPhotoRefusal } from './find-photo-refusal.util';

const LIMITS = { formats: ['image/jpeg', 'image/png', 'image/webp'], maxUploadBytes: 2097152 };

describe('findPhotoRefusal', () => {
  it('F-23 AC-3: accepts a file of exactly the limit and refuses one a byte above it', () => {
    expect(findPhotoRefusal({ type: 'image/png', size: LIMITS.maxUploadBytes }, LIMITS)).toBeNull();
    expect(findPhotoRefusal({ type: 'image/png', size: LIMITS.maxUploadBytes + 1 }, LIMITS)).toBe(
      PhotoRefusal.TooLarge
    );
  });

  it('F-23 AC-3: refuses a type outside the allowed ones, even when it is also too large', () => {
    expect(findPhotoRefusal({ type: 'image/gif', size: 10 }, LIMITS)).toBe(PhotoRefusal.WrongType);
    expect(findPhotoRefusal({ type: 'image/gif', size: LIMITS.maxUploadBytes + 1 }, LIMITS)).toBe(
      PhotoRefusal.WrongType
    );
  });
});
