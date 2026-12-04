import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Photo } from '@shared/api/generated/api-models';
import { RoomPhotos } from './room-photos';

const buildPhoto = (id: string): Photo => ({
  id,
  small: `/photos/${id}-s.webp`,
  medium: `/photos/${id}-m.webp`,
  large: `/photos/${id}-l.webp`,
});

describe('RoomPhotos', () => {
  let fixture: ComponentFixture<RoomPhotos>;
  let element: HTMLElement;

  const readThumbnails = (): HTMLButtonElement[] => [
    ...element.querySelectorAll<HTMLButtonElement>('li button'),
  ];
  const readMainSource = (): string | null =>
    element.querySelector('ht-photo img')?.getAttribute('src') ?? null;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RoomPhotos] }).compileComponents();
    fixture = TestBed.createComponent(RoomPhotos);
    element = fixture.nativeElement as HTMLElement;
  });

  it('F-22 AC-1: shows the first photo large and every photo as a named thumbnail, the chosen one current', async () => {
    fixture.componentRef.setInput('photos', [buildPhoto('a'), buildPhoto('b'), buildPhoto('c')]);
    await fixture.whenStable();

    expect(readThumbnails().map(button => button.getAttribute('aria-label'))).toEqual([
      'Фото 1',
      'Фото 2',
      'Фото 3',
    ]);
    expect(readThumbnails().map(button => button.getAttribute('aria-current'))).toEqual([
      'true',
      null,
      null,
    ]);
    expect(readThumbnails().map(button => button.classList.contains('border-primary'))).toEqual([
      true,
      false,
      false,
    ]);
    expect(readMainSource()).toContain('a-l.webp');
  });

  it('F-22 AC-1: a thumbnail makes its photo the large one', async () => {
    fixture.componentRef.setInput('photos', [buildPhoto('a'), buildPhoto('b')]);
    await fixture.whenStable();

    readThumbnails()[1]?.click();
    await fixture.whenStable();

    expect(readThumbnails()[1]?.getAttribute('aria-current')).toBe('true');
    expect(readMainSource()).toContain('b-l.webp');
  });

  it('F-22 AC-1: a room without photos shows the default picture and no thumbnails', async () => {
    await fixture.whenStable();

    expect(readThumbnails()).toHaveLength(0);
    expect(readMainSource()).toContain('placeholder');
  });
});
