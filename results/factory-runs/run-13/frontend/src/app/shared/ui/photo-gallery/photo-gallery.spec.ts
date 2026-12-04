import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Photo } from '@shared/api/generated/api-models';
import { PHOTO_CONFIG } from '@shared/ui/photo/photo.config';
import { PHOTO_GALLERY_TEXT } from './photo-gallery.constants';
import { PhotoGallery } from './photo-gallery';

const buildPhotos = (count: number): Photo[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    small: `/photos/p${index + 1}/small`,
    medium: `/photos/p${index + 1}/medium`,
    large: `/photos/p${index + 1}/large`,
  }));

describe('PhotoGallery', () => {
  let fixture: ComponentFixture<PhotoGallery>;
  let element: HTMLElement;

  const find = (selector: string): HTMLElement => element.querySelector(selector) as HTMLElement;
  /** The gallery's own buttons: the viewer's are in its dialog. */
  const listOwnButtons = (): HTMLButtonElement[] =>
    [...element.querySelectorAll<HTMLButtonElement>('button')].filter(
      button => !button.closest('[role="dialog"]')
    );
  const listPlaceNames = (): (string | null)[] =>
    listOwnButtons().map(button => button.getAttribute('aria-label'));
  const readViewerCounter = (): string | undefined =>
    find('[role="dialog"] p')?.textContent?.trim();

  async function show(count: number): Promise<void> {
    fixture.componentRef.setInput('photos', buildPhotos(count));
    fixture.componentRef.setInput('origin', '');
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PhotoGallery] }).compileComponents();
    fixture = TestBed.createComponent(PhotoGallery);
    element = fixture.nativeElement;
  });

  afterEach(() => {
    fixture.destroy();
    document.body.classList.remove('overflow-hidden');
  });

  it('F-12 AC-2: three or more photos are one large place and two small, the third with «Усі фото · N»', async () => {
    await show(8);

    expect(listPlaceNames()).toEqual([
      PHOTO_GALLERY_TEXT.open(1),
      PHOTO_GALLERY_TEXT.open(2),
      PHOTO_GALLERY_TEXT.open(3),
      null,
    ]);
    expect(listOwnButtons()[3].textContent).toContain('Усі фото · 8');
    expect(listOwnButtons()[3].classList.contains('on-scrim')).toBe(true);
    expect(find('div.grid')?.className).toContain('lg:grid-cols-[2fr_1fr]');
    expect(listOwnButtons()[0].classList.contains('lg:row-span-2')).toBe(true);
    expect(element.querySelectorAll('figure img')).toHaveLength(3);
  });

  it('F-12 AC-2: two photos are the large place and the second on the upper small place, with «Усі фото · 2» and no third', async () => {
    await show(2);

    expect(listPlaceNames()).toEqual([
      PHOTO_GALLERY_TEXT.open(1),
      PHOTO_GALLERY_TEXT.open(2),
      null,
    ]);
    expect(listOwnButtons()[2].textContent).toContain('Усі фото · 2');
    expect(listOwnButtons()[2].classList.contains('on-scrim')).toBe(true);
    expect(element.querySelectorAll('figure img')).toHaveLength(2);
  });

  it('F-12 AC-2: one photo takes the full width, a single place with no «Усі фото»', async () => {
    await show(1);

    expect(listPlaceNames()).toEqual([PHOTO_GALLERY_TEXT.open(1)]);
    expect(find('div.h-72')).not.toBeNull();
    expect(element.textContent).not.toContain('Усі фото');
  });

  it('F-12 AC-2: no photo is the brand’s default picture alone, one place that is not a button', async () => {
    await show(0);

    expect(listOwnButtons()).toHaveLength(0);
    const images = element.querySelectorAll('figure img');
    expect(images).toHaveLength(1);
    expect(images[0].getAttribute('src')).toBe(PHOTO_CONFIG.placeholder);
    expect(find('[role="dialog"]')).toBeNull();
  });

  it('F-12 AC-2: a pressed photo opens the viewer at itself: the second at «2 / 8», the third at «3 / 8»', async () => {
    await show(8);
    expect(find('[role="dialog"]')).toBeNull();

    listOwnButtons()[1].click();
    await fixture.whenStable();
    expect(readViewerCounter()).toBe('2 / 8');

    find('[role="dialog"] button[aria-label="Закрити"]').click();
    await fixture.whenStable();
    expect(find('[role="dialog"]')).toBeNull();

    listOwnButtons()[2].click();
    await fixture.whenStable();
    expect(readViewerCounter()).toBe('3 / 8');
  });

  it('F-12 AC-2: «Усі фото» opens the viewer at the first photo', async () => {
    await show(8);

    listOwnButtons()[3].click();
    await fixture.whenStable();

    expect(readViewerCounter()).toBe('1 / 8');
  });
});
