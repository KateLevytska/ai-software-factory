import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PhotoGalleryVariant } from '@shared/models/photo-gallery-variant.enum';
import { MediaGallery } from './media-gallery';

describe('MediaGallery', () => {
  let fixture: ComponentFixture<MediaGallery>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();
    fixture = TestBed.createComponent(MediaGallery);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('F-12 AC-1: shows a section for each of the three components, headed by its tag', () => {
    expect(
      [...element.querySelectorAll('h2[id^="gallery-section-"]')].map(heading =>
        heading.textContent?.trim()
      )
    ).toEqual(['ht-photo-viewer', 'ht-photo-gallery', 'ht-photos-queue']);
  });

  it('F-12 AC-1: draws the viewer open, in the flow, with its thumbnails shown and then hidden', () => {
    const viewers = [...element.querySelectorAll('ht-photo-viewer')].filter(
      viewer => !viewer.closest('ht-photo-gallery')
    );

    expect(viewers).toHaveLength(2);
    expect(viewers.map(viewer => viewer.querySelectorAll('ul button').length)).toEqual([8, 0]);
    expect(viewers[0].querySelector('p')?.textContent?.trim()).toBe('2 / 8');
  });

  it('F-12 AC-1: draws the gallery in each of its four layouts, in the design’s order', () => {
    const cells = [...element.querySelectorAll('ht-photo-gallery')];

    expect(
      [...element.querySelectorAll('ht-photo-gallery')].map(gallery =>
        gallery.closest('ht-gallery-cell')?.querySelector('h3')?.textContent?.trim()
      )
    ).toEqual(Object.values(PhotoGalleryVariant));
    expect(cells.map(cell => cell.querySelectorAll('figure').length)).toEqual([3, 2, 1, 1]);
  });

  it('F-12 AC-1: draws the queue with a saved, an uploading and a refused photo, and empty', () => {
    const queues = [...element.querySelectorAll('ht-photos-queue')];

    expect(queues).toHaveLength(2);
    expect(queues[0].querySelectorAll('ul > li')).toHaveLength(3);
    expect(queues[0].querySelector('[role="progressbar"]')).not.toBeNull();
    expect(queues[0].querySelector('[role="alert"]')).not.toBeNull();
    expect(queues[1].querySelector('ul')).toBeNull();
  });
});
