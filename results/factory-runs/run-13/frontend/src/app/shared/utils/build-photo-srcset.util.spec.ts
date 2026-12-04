import { describe, it, expect } from 'vitest';
import { buildPhotoSrcset } from './build-photo-srcset.util';

const PHOTO = {
  id: 'p1',
  small: '/photos/p1/small',
  medium: '/photos/p1/medium',
  large: '/photos/p1/large',
};

describe('buildPhotoSrcset', () => {
  it('F-06 AC-2: lists the three renditions on the API, smallest first, each with its width', () => {
    expect(
      buildPhotoSrcset(PHOTO, { small: 480, medium: 960, large: 1920 }, 'http://api.test')
    ).toBe(
      'http://api.test/photos/p1/small 480w, http://api.test/photos/p1/medium 960w, http://api.test/photos/p1/large 1920w'
    );
  });

  it('F-06 AC-2: takes the widths it is given, never its own', () => {
    expect(buildPhotoSrcset(PHOTO, { small: 1, medium: 2, large: 3 }, '')).toBe(
      '/photos/p1/small 1w, /photos/p1/medium 2w, /photos/p1/large 3w'
    );
  });
});
