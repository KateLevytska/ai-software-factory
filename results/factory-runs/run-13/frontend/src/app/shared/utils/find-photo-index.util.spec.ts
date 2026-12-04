import { describe, it, expect } from 'vitest';
import { PhotoDirection } from '../models/photo-direction.enum';
import { findPhotoIndex } from './find-photo-index.util';

describe('findPhotoIndex', () => {
  it('F-12 AC-2: moves to the photo after and before, the last and the first meeting', () => {
    expect(findPhotoIndex(1, 5, PhotoDirection.Next)).toBe(2);
    expect(findPhotoIndex(4, 5, PhotoDirection.Next)).toBe(0);
    expect(findPhotoIndex(1, 5, PhotoDirection.Previous)).toBe(0);
    expect(findPhotoIndex(0, 5, PhotoDirection.Previous)).toBe(4);
  });

  it('F-12 AC-2: stays on the first when there is no photo', () => {
    expect(findPhotoIndex(0, 0, PhotoDirection.Next)).toBe(0);
  });
});
