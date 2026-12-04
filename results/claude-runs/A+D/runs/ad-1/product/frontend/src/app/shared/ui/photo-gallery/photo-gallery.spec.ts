import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PhotoGallery } from './photo-gallery';
import { PhotoGalleryTexts } from '../../models/photo-gallery-texts.model';

const TEXTS: PhotoGalleryTexts = {
  allPhotos: count => `Усі фото · ${count}`,
  photoAlt: (position, count) => `Forest Lodge, фото ${position} з ${count}`,
  viewerLabel: 'Фото готелю',
  thumbnails: 'Мініатюри',
};
const PHOTOS = [
  '/samples/cards/card-1.webp',
  '/samples/cards/card-2.webp',
  '/samples/cards/card-3.webp',
  '/samples/cards/card-4.webp',
];

describe('PhotoGallery', () => {
  let fixture: ComponentFixture<PhotoGallery>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PhotoGallery] }).compileComponents();
    fixture = TestBed.createComponent(PhotoGallery);
    fixture.componentRef.setInput('photos', PHOTOS);
    fixture.componentRef.setInput('texts', TEXTS);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('shows the first three photos as decoration, the first one large', () => {
    const mosaic = Array.from(element.querySelectorAll<HTMLImageElement>('img[fill]'));
    expect(mosaic.map(photo => photo.getAttribute('src'))).toEqual(PHOTOS.slice(0, 3));
    expect(mosaic.every(photo => photo.getAttribute('alt') === '')).toBe(true);
  });

  const findButton = (label: string): HTMLButtonElement | undefined =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('button')).find(
      button => button.textContent?.trim() === label || button.getAttribute('aria-label') === label
    );

  it('names the count of every photo on its button', () => {
    expect(findButton('Усі фото · 4')).toBeDefined();
  });

  it('opens the viewer at the photo pressed', async () => {
    findButton('Forest Lodge, фото 2 з 4')?.click();
    await fixture.whenStable();
    expect(document.querySelector('img[alt="Forest Lodge, фото 2 з 4"]')).not.toBeNull();
  });

  it('shows one photo the full width, and two without an empty place', async () => {
    fixture.componentRef.setInput('photos', PHOTOS.slice(0, 1));
    await fixture.whenStable();
    expect(element.querySelectorAll('img[fill]')).toHaveLength(1);
    fixture.componentRef.setInput('photos', PHOTOS.slice(0, 2));
    await fixture.whenStable();
    expect(element.querySelectorAll('img[fill]')).toHaveLength(2);
  });

  it('opens every photo full screen, each named', async () => {
    findButton('Усі фото · 4')?.click();
    await fixture.whenStable();
    const named = document.querySelector('img[alt="Forest Lodge, фото 1 з 4"]');
    expect(named).not.toBeNull();
  });

  it('keeps one place and no button without photos', async () => {
    fixture.componentRef.setInput('photos', []);
    await fixture.whenStable();
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('button')).toBeNull();
  });

  it("shows the brand's default picture once, the full width, without photos", async () => {
    fixture.componentRef.setInput('photos', []);
    fixture.componentRef.setInput('placeholder', '/brand/placeholder.svg');
    await fixture.whenStable();
    expect(Array.from(element.querySelectorAll('img'), image => image.getAttribute('src'))).toEqual(
      ['/brand/placeholder.svg']
    );
  });
});
