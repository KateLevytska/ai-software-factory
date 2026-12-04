import { describe, it, expect } from 'vitest';
import { PhotoFocus } from './photo-focus.enum';
import { toPhotoFocus } from './to-photo-focus.util';

describe('toPhotoFocus', () => {
  it("reads a brand photo's focus as the side kept in view", () => {
    expect(toPhotoFocus('right')).toBe(PhotoFocus.Right);
    expect(toPhotoFocus('left')).toBe(PhotoFocus.Left);
  });

  it('keeps the centre for a side it does not know', () => {
    expect(toPhotoFocus('top')).toBe(PhotoFocus.Center);
  });
});
