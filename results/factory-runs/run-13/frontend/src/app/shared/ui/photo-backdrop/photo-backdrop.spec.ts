import { describe, it, expect } from 'vitest';
import { NgOptimizedImage } from '@angular/common';
import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { PhotoBackdrop } from './photo-backdrop';

@Component({
  imports: [PhotoBackdrop],
  template: ` <ht-photo-backdrop><p class="content">Over the photo</p></ht-photo-backdrop> `,
})
class DefaultPhotoHost {}

@Component({
  imports: [PhotoBackdrop, NgOptimizedImage],
  template: `
    <ht-photo-backdrop>
      <img slot="photo" ngSrc="/brand/auth-background.webp" fill alt="" />
      <p class="content">Over the photo</p>
    </ht-photo-backdrop>
  `,
})
class OwnPhotoHost {}

async function renderBackdrop(ownPhoto: boolean): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(ownPhoto ? OwnPhotoHost : DefaultPhotoHost);
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('PhotoBackdrop', () => {
  it('F-06 AC-3: blurs the photo by the brand’s blur (`blur-backdrop`) scaled past the edges, and the content over it is not inside the blurred layer', async () => {
    const element = await renderBackdrop(false);
    const photoLayer = element.querySelector('img')?.parentElement as HTMLElement;
    for (const name of [
      '[&_img]:blur-backdrop',
      '[&_img]:scale-105',
      '[&_img]:object-cover',
      'overflow-hidden',
    ])
      expect(photoLayer.classList.contains(name)).toBe(true);
    const content = element.querySelector('.content') as HTMLElement;
    expect(photoLayer.contains(content)).toBe(false);
    expect(content.closest('[class*="blur-backdrop"]')).toBeNull();
    // The content lies on the scrim, whose own colours it takes.
    expect(content.closest('.on-scrim')).not.toBeNull();
  });

  it('F-06 AC-1: lays the overlay colour over the photo and the content over both, filling the height', async () => {
    const element = await renderBackdrop(false);
    const root = element.querySelector('ht-photo-backdrop > div') as HTMLElement;
    for (const name of ['relative', 'isolate', 'flex', 'flex-1', 'bg-scrim', 'on-scrim'])
      expect(root.classList.contains(name)).toBe(true);
    expect(Array.from(root.children).map(child => child.className.split(' ')[0])).toEqual([
      'absolute',
      'absolute',
      'relative',
    ]);
    expect(root.children[1].classList.contains('bg-scrim/70')).toBe(true);
    expect(root.children[2].contains(element.querySelector('.content'))).toBe(true);
  });

  it('F-43 AC-2: clips only the scaled photo layer, so a panel opening over the content past the backdrop is not cut off', async () => {
    const element = await renderBackdrop(false);
    const root = element.querySelector('ht-photo-backdrop > div') as HTMLElement;
    expect(root.className).not.toMatch(/\boverflow-/);
    expect(root.children[0].classList.contains('overflow-hidden')).toBe(true);
    expect(root.children[2].className).not.toMatch(/\boverflow-/);
  });

  it('F-06 AC-1: draws the brand’s resource photo, decorative, when no photo is given', async () => {
    const element = await renderBackdrop(false);
    const photo = element.querySelector('img') as HTMLImageElement;
    expect(photo.getAttribute('src')).toBe(BRAND_CONFIG.resourcePhotoSrc);
    expect(photo.getAttribute('alt')).toBe('');
  });

  it('F-06 AC-1: leaves no broken image when the brand’s photo does not load: the overlay and the content stay', async () => {
    const element = await renderBackdrop(false);
    const fixtureElement = element.querySelector('img') as HTMLImageElement;
    fixtureElement.dispatchEvent(new Event('error'));
    await TestBed.inject(ApplicationRef).whenStable();
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('.bg-scrim\\/70')).not.toBeNull();
    expect(element.querySelector('.content')?.textContent).toBe('Over the photo');
  });

  it('F-06 AC-1: draws the photo of the slot instead of the default', async () => {
    const element = await renderBackdrop(true);
    const photos = element.querySelectorAll('img');
    expect(photos).toHaveLength(1);
    expect(photos[0].getAttribute('src')).toBe('/brand/auth-background.webp');
  });
});
