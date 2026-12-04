import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { environment } from '@env/environment';
import { PHOTO_CONFIG } from './photo.config';
import { PhotoPlace } from './photo';

const API = environment.apiBaseUrl;
const PHOTO = {
  id: 'p1',
  small: '/photos/p1/small',
  medium: '/photos/p1/medium',
  large: '/photos/p1/large',
};
const OTHER_PHOTO = {
  id: 'p2',
  small: '/photos/p2/small',
  medium: '/photos/p2/medium',
  large: '/photos/p2/large',
};

describe('Photo', () => {
  let fixture: ComponentFixture<PhotoPlace>;
  let element: HTMLElement;

  const findImage = (): HTMLImageElement => element.querySelector('img') as HTMLImageElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PhotoPlace] }).compileComponents();
    fixture = TestBed.createComponent(PhotoPlace);
    element = fixture.nativeElement;
  });

  it('F-06 AC-1: is the template’s figure: 4:3, cover-fitted, with the image filling it and no box of its own', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    await fixture.whenStable();
    const figure = element.querySelector('figure') as HTMLElement;
    for (const name of [
      'relative',
      'aspect-4/3',
      'w-full',
      'overflow-hidden',
      'bg-background',
      '[&_img]:size-full',
      '[&_img]:object-cover',
    ])
      expect(figure.classList.contains(name)).toBe(true);
    expect(element.classList.contains('contents')).toBe(true);
  });

  it('F-08 AC-1: puts the classes a card gives the place on its figure, beside its own', async () => {
    fixture.componentRef.setInput('class', 'sm:w-60 sm:shrink-0');
    await fixture.whenStable();
    const figure = element.querySelector('figure') as HTMLElement;
    expect(figure.classList.contains('sm:w-60')).toBe(true);
    expect(figure.classList.contains('sm:shrink-0')).toBe(true);
    expect(figure.classList.contains('aspect-4/3')).toBe(true);
  });

  it('F-06 AC-2: has the srcset of the three renditions at photos.srcsetWidths, its size set and lazy loading', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    fixture.componentRef.setInput('alt', 'Forest Lodge');
    await fixture.whenStable();
    const { small, medium, large } = PRODUCT_CONFIG.photos.srcsetWidths;
    expect(findImage().getAttribute('srcset')).toBe(
      `${API}${PHOTO.small} ${small}w, ${API}${PHOTO.medium} ${medium}w, ${API}${PHOTO.large} ${large}w`
    );
    expect(findImage().getAttribute('src')).toBe(`${API}${PHOTO.large}`);
    expect(findImage().getAttribute('width')).toBe(String(PHOTO_CONFIG.inlineSizePx));
    expect(findImage().getAttribute('height')).toBe(String(PHOTO_CONFIG.blockSizePx));
    expect(findImage().getAttribute('loading')).toBe('lazy');
    expect(findImage().getAttribute('fetchpriority')).not.toBe('high');
    expect(findImage().getAttribute('alt')).toBe('Forest Lodge');
  });

  it('F-06 AC-2: tells the browser the width the screen gives the place', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    fixture.componentRef.setInput('sizes', '(min-width: 1280px) 400px, 100vw');
    await fixture.whenStable();
    expect(findImage().getAttribute('sizes')).toBe('(min-width: 1280px) 400px, 100vw');
  });

  it('F-06 AC-2: reads the renditions from the origin it is given instead of the API', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    fixture.componentRef.setInput('origin', '');
    await fixture.whenStable();
    expect(findImage().getAttribute('src')).toBe(PHOTO.large);
    expect(findImage().getAttribute('srcset')).toContain(`${PHOTO.small} `);
    expect(findImage().getAttribute('srcset')).not.toContain(API);
  });

  it('F-06 AC-2: loads the main photo of a screen at once, not lazily', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    fixture.componentRef.setInput('priority', true);
    await fixture.whenStable();
    expect(findImage().getAttribute('fetchpriority')).toBe('high');
    expect(findImage().getAttribute('loading')).toBe('eager');
  });

  it('F-06 AC-2: shows the default picture, with its size and alt text, when there is no photo', async () => {
    fixture.componentRef.setInput('alt', 'Forest Lodge');
    await fixture.whenStable();
    expect(findImage().getAttribute('src')).toBe(PHOTO_CONFIG.placeholder);
    expect(findImage().hasAttribute('srcset')).toBe(false);
    expect(findImage().getAttribute('width')).toBe(String(PHOTO_CONFIG.inlineSizePx));
    expect(findImage().getAttribute('height')).toBe(String(PHOTO_CONFIG.blockSizePx));
    expect(findImage().getAttribute('alt')).toBe('Forest Lodge');
  });

  it('F-06 AC-2: shows the default picture, keeping its size and alt text, when the file does not load', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    fixture.componentRef.setInput('alt', 'Forest Lodge');
    await fixture.whenStable();
    expect(findImage().getAttribute('src')).toBe(`${API}${PHOTO.large}`);

    findImage().dispatchEvent(new Event('error'));
    await fixture.whenStable();

    expect(findImage().getAttribute('src')).toBe(PHOTO_CONFIG.placeholder);
    expect(findImage().hasAttribute('srcset')).toBe(false);
    expect(findImage().getAttribute('width')).toBe(String(PHOTO_CONFIG.inlineSizePx));
    expect(findImage().getAttribute('alt')).toBe('Forest Lodge');
  });

  it('F-06 AC-2: leaves no broken frame when not even the default picture loads', async () => {
    await fixture.whenStable();
    findImage().dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('figure')).not.toBeNull();
  });

  it('F-06 AC-2: tries a new photo again after the previous one failed', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    await fixture.whenStable();
    findImage().dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(findImage().getAttribute('src')).toBe(PHOTO_CONFIG.placeholder);

    fixture.componentRef.setInput('photo', OTHER_PHOTO);
    await fixture.whenStable();

    expect(findImage().getAttribute('src')).toBe(`${API}${OTHER_PHOTO.large}`);
  });
});
