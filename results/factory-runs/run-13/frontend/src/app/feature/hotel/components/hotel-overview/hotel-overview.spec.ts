import { describe, it, expect, beforeEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildPhoto } from '@shared/testing/build-room-offer';
import { MAP_LINK, buildHotelDetails } from '../../testing/build-hotel-details';
import { toHotelDetails } from '../../utils/to-hotel-details.util';
import { HotelOverview } from './hotel-overview';

describe('HotelOverview', () => {
  let fixture: ComponentFixture<HotelOverview>;
  let element: HTMLElement;

  async function show(overrides: Parameters<typeof buildHotelDetails>[0] = {}) {
    fixture.componentRef.setInput(
      'hotel',
      toHotelDetails(buildHotelDetails(overrides), PRODUCT_CONFIG.identity.locale)
    );
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HotelOverview],
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(HotelOverview);
    element = fixture.nativeElement;
  });

  it('F-21 AC-1: shows the name as the page’s one h1 with its stars, the place, the description and the amenities in words', async () => {
    await show();
    expect(element.querySelectorAll('h1')).toHaveLength(1);
    expect(element.querySelector('h1')?.textContent).toBe('Forest Lodge');
    expect(element.querySelector('header')?.textContent).toContain('Яремче, Україна');
    expect(element.querySelector('header')?.textContent).toContain('4 зірки');
    expect(element.textContent).toContain('Дерев’яний готель серед смерекового лісу.');
    expect(element.textContent).toContain('Wi-Fi');
    expect(element.textContent).toContain('Паркінг');
    expect(element.querySelector('nav a')?.getAttribute('href')).toBe('/hotels');
  });

  it('F-21 AC-1: shows the score with one decimal, its word and the reviews only when there is one @BKG-REV-001', async () => {
    await show();
    expect(element.querySelector('ht-score')?.textContent).toContain('4,6');
    expect(element.querySelector('ht-score')?.textContent).toContain('128 відгуків');
    await show({ score: null, reviewCount: null });
    expect(element.querySelector('ht-score')).toBeNull();
  });

  it('F-21 AC-1: gives the hotel’s Google Maps link, opened in a new tab', async () => {
    await show();
    const link = element.querySelector('a[target="_blank"]');
    expect(link?.getAttribute('href')).toBe(MAP_LINK);
  });

  it('F-21 AC-6: one photo is one place and no photo is the default picture, not a button', async () => {
    await show({ photos: [buildPhoto()] });
    expect(element.querySelectorAll('ht-photo-gallery button')).toHaveLength(1);
    await show({ photos: [] });
    expect(element.querySelectorAll('ht-photo-gallery button')).toHaveLength(0);
    expect(element.querySelectorAll('ht-photo-gallery ht-photo')).toHaveLength(1);
  });
});
