import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildPhotoImage } from './build-photo-image.util';

const PHOTO = { id: 'p1', small: '/p1/small', medium: '/p1/medium', large: '/p1/large' };

describe('buildPhotoImage', () => {
  it('F-08 AC-1: takes the large rendition as the source and lists the three at photos.srcsetWidths', () => {
    const { small, medium, large } = PRODUCT_CONFIG.photos.srcsetWidths;
    const image = buildPhotoImage(PHOTO, 'https://api.test', '50vw');
    expect(image.src).toBe('https://api.test/p1/large');
    expect(image.srcset).toBe(
      `https://api.test/p1/small ${small}w, https://api.test/p1/medium ${medium}w, https://api.test/p1/large ${large}w`
    );
    expect(image.sizes).toBe('50vw');
  });

  it('F-08 AC-1: reads the paths from this site when the origin is empty', () => {
    expect(buildPhotoImage(PHOTO, '', '100vw').src).toBe('/p1/large');
  });
});
