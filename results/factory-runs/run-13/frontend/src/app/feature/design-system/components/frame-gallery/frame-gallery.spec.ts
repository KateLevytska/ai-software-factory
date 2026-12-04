import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PHOTO_CONFIG } from '@shared/ui/photo/photo.config';
import { FRAME_TEXT } from '../../models/frame-samples.constants';
import { FrameGallery } from './frame-gallery';

describe('FrameGallery', () => {
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FrameGallery],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(FrameGallery);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-06 AC-1: shows a section for each of the five components, headed by its tag', () => {
    const headings = [...element.querySelectorAll('h2')].map(heading =>
      heading.textContent?.trim()
    );
    expect(headings).toEqual([
      'ht-footer',
      'ht-page',
      'ht-photo-backdrop',
      'ht-breadcrumbs',
      'ht-photo',
    ]);
  });

  it('F-06 AC-1: shows the page in its default variant with the header and the footer, and bare with neither', () => {
    const pages = [...element.querySelectorAll('ht-page')];
    expect(pages).toHaveLength(2);
    expect(pages.map(page => page.querySelector('footer') !== null)).toEqual([true, false]);
    expect(pages.map(page => page.textContent?.includes(FRAME_TEXT.header))).toEqual([true, false]);
    expect(pages.every(page => page.querySelector('main h3') !== null)).toBe(true);
  });

  it('F-06 AC-1: shows the backdrop with the default photo and with one of its own, the content over each', () => {
    const backdrops = [...element.querySelectorAll('ht-photo-backdrop')];
    expect(backdrops).toHaveLength(2);
    expect(backdrops.map(backdrop => backdrop.querySelectorAll('img').length)).toEqual([1, 1]);
    expect(backdrops[0].querySelector('img')?.getAttribute('src')).not.toBe(
      backdrops[1].querySelector('img')?.getAttribute('src')
    );
    expect(backdrops.every(backdrop => backdrop.textContent?.includes(FRAME_TEXT.overPhoto))).toBe(
      true
    );
  });

  it('F-06 AC-1: shows the breadcrumbs of two and of three steps, the last of each the page itself', () => {
    const lists = [...element.querySelectorAll('ht-breadcrumbs ol')];
    expect(lists.map(list => list.querySelectorAll('li:not([aria-hidden])').length)).toEqual([
      2, 3,
    ]);
    expect(lists.map(list => list.querySelectorAll('[aria-current="page"]').length)).toEqual([
      1, 1,
    ]);
  });

  it('F-06 AC-2: shows the photo with its srcset and the same place with the default picture when it has none', () => {
    const photos = [...element.querySelectorAll('ht-photo img')];
    expect(photos).toHaveLength(2);
    expect(photos[0].getAttribute('srcset')).toContain('480w');
    expect(photos[0].getAttribute('src')).not.toBe(PHOTO_CONFIG.placeholder);
    expect(photos[1].getAttribute('src')).toBe(PHOTO_CONFIG.placeholder);
    expect(photos[1].hasAttribute('srcset')).toBe(false);
  });
});
