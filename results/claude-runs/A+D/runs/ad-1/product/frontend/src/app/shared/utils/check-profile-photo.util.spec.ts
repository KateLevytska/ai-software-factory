import { describe, it, expect } from 'vitest';
import { PROFILE_PHOTO_CONFIG } from '@shared/config/profile-photo.config';
import { PhotoProblem } from '@shared/models/photo-problem.enum';
import { checkProfilePhoto } from './check-profile-photo.util';

describe('checkProfilePhoto', () => {
  it("DEF-ACC-11: accepts a photo of the product's formats up to its size limit", () => {
    expect(
      checkProfilePhoto({ type: 'image/png', size: PROFILE_PHOTO_CONFIG.maxBytes })
    ).toBeNull();
    expect(checkProfilePhoto({ type: 'image/jpeg', size: 1 })).toBeNull();
  });

  it('DEF-ACC-11: refuses another type and a larger file', () => {
    expect(checkProfilePhoto({ type: 'image/gif', size: 1 })).toBe(PhotoProblem.Type);
    expect(checkProfilePhoto({ type: 'image/png', size: PROFILE_PHOTO_CONFIG.maxBytes + 1 })).toBe(
      PhotoProblem.Size
    );
  });
});
