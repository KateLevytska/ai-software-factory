import { describe, it, expect } from 'vitest';
import { PhotoGalleryVariant } from '../models/photo-gallery-variant.enum';
import { findPhotoGalleryVariant } from './find-photo-gallery-variant.util';

describe('findPhotoGalleryVariant', () => {
  it('F-12 AC-2: lays out three or more photos, two, one and none each its own way', () => {
    expect(findPhotoGalleryVariant(8)).toBe(PhotoGalleryVariant.Default);
    expect(findPhotoGalleryVariant(3)).toBe(PhotoGalleryVariant.Default);
    expect(findPhotoGalleryVariant(2)).toBe(PhotoGalleryVariant.Two);
    expect(findPhotoGalleryVariant(1)).toBe(PhotoGalleryVariant.One);
    expect(findPhotoGalleryVariant(0)).toBe(PhotoGalleryVariant.None);
  });
});
