import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CARD_SAMPLE_TEXT } from '../../models/card-samples.constants';
import { HOTEL_PAGE_SAMPLE_MAP } from '../../models/hotel-page-samples.constants';
import { HotelPageGallery } from './hotel-page-gallery';

describe('HotelPageGallery', () => {
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HotelPageGallery],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(HotelPageGallery);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-21 AC-1: shows a section for each of the four components of the hotel page, headed by its tag', () => {
    const tags = [...element.querySelectorAll('h2[id^="gallery-section-"]')];
    expect(tags.map(heading => heading.textContent?.trim())).toEqual([
      'ht-hotel-header',
      'ht-hotel-info',
      'ht-room-list',
      'ht-rooms-section',
    ]);
  });

  it('F-21 AC-1: shows the hotel header with the way back, the name with its stars and the place', () => {
    const header = element.querySelector('ht-hotel-header header') as HTMLElement;
    expect(header.querySelector('nav')).not.toBeNull();
    expect(header.textContent).toContain(CARD_SAMPLE_TEXT.hotel);
    expect(header.textContent).toContain(CARD_SAMPLE_TEXT.place);
  });

  it('F-21 AC-1: shows the hotel info with a score and without one, the map link in a new tab', () => {
    const infos = [...element.querySelectorAll('ht-hotel-info')];
    expect(infos.map(info => info.querySelector('ht-score') !== null)).toEqual([true, false]);
    for (const info of infos)
      expect(info.querySelector('a[target="_blank"]')?.getAttribute('href')).toBe(
        HOTEL_PAGE_SAMPLE_MAP.link
      );
  });

  it('F-21 AC-4: shows the room list with the skeleton cards of the rooms loading, one item each', () => {
    const items = [...element.querySelectorAll('ht-room-list > ul > li')];
    expect(items).toHaveLength(2);
    expect(items.every(item => item.querySelector('ht-skeleton-card') !== null)).toBe(true);
  });

  it('F-21 AC-3: shows the rooms section with its heading, the search and what it found', () => {
    const section = element.querySelector('ht-rooms-section section') as HTMLElement;
    expect([...section.children].map(child => child.tagName)).toEqual([
      'H2',
      'HT-SEARCH-PANEL',
      'HT-EMPTY-STATE',
    ]);
  });
});
