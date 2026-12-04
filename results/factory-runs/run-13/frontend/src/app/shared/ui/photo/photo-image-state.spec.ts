import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { Photo } from '@shared/api/generated/api-models';
import { PHOTO_CONFIG } from './photo.config';
import { PhotoImageState } from './photo-image-state';

const PHOTO: Photo = { id: 'p1', small: '/s', medium: '/m', large: '/l' };
const OTHER: Photo = { id: 'p2', small: '/s2', medium: '/m2', large: '/l2' };

function buildState(photo: Photo | null): {
  photo: ReturnType<typeof signal<Photo | null>>;
  state: PhotoImageState;
} {
  const source = signal<Photo | null>(photo);
  return {
    photo: source,
    state: new PhotoImageState(source, signal('https://api.test'), signal('50vw')),
  };
}

describe('PhotoImageState', () => {
  it('F-08 AC-1: gives the photo’s image from the origin with the sizes it is told, and the default picture beside it', () => {
    const { state } = buildState(PHOTO);
    expect(state.image()?.src).toBe('https://api.test/l');
    expect(state.image()?.sizes).toBe('50vw');
    expect(state.placeholder()).toBe(PHOTO_CONFIG.placeholder);
  });

  it('F-08 AC-1: has no image without a photo, so the default picture shows', () => {
    expect(buildState(null).state.image()).toBeNull();
  });

  it('F-08 AC-1: drops the image once its file failed, and tries a new photo again', () => {
    const { photo, state } = buildState(PHOTO);
    state.fail();
    expect(state.image()).toBeNull();
    photo.set(OTHER);
    expect(state.image()?.src).toBe('https://api.test/l2');
  });

  it('F-08 AC-1: leaves nothing once not even the default picture loaded', () => {
    const { state } = buildState(null);
    state.failPlaceholder();
    expect(state.placeholder()).toBeNull();
  });
});
