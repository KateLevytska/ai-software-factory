import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PHOTO_CONFIG } from '@shared/ui/photo/photo.config';
import { PHOTO_SAMPLE } from '../../models/frame-samples.constants';
import { CARD_SAMPLE_TEXT, CARD_SAMPLE_VALUES } from '../../models/card-samples.constants';
import { OffersGallery } from './offers-gallery';

describe('OffersGallery', () => {
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OffersGallery],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(OffersGallery);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-08 AC-1: shows a section for each of the three cards, headed by its tag', () => {
    expect([...element.querySelectorAll('h2')].map(heading => heading.textContent?.trim())).toEqual(
      ['ht-hotel-card', 'ht-room-card', 'ht-booking-card']
    );
  });

  it('F-08 AC-1: shows the list’s hotel card with a score and without one, and the mosaic’s with a photo and with the default picture', () => {
    const cards = [...element.querySelectorAll('ht-hotel-card article')];
    expect(cards).toHaveLength(4);
    expect(cards.map(card => card.classList.contains('glass-card'))).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(cards.map(card => card.querySelector('ht-score') !== null)).toEqual([
      true,
      false,
      false,
      false,
    ]);
    const mosaicImages = cards.slice(2).map(card => card.querySelector('img')?.getAttribute('src'));
    expect(mosaicImages[1]).toBe(PHOTO_CONFIG.placeholder);
    expect(mosaicImages[0]).not.toBe(PHOTO_CONFIG.placeholder);
    expect(mosaicImages[0]).toBe(PHOTO_SAMPLE.large);
  });

  it('F-08 AC-1: shows the prices as the formatter writes them, per night and for the stay', () => {
    const room = element.querySelector('ht-room-card') as HTMLElement;
    expect(room.textContent).toContain(`${CARD_SAMPLE_VALUES.night} / ніч`);
    expect(room.textContent).toContain(
      `${CARD_SAMPLE_VALUES.stay} за ${CARD_SAMPLE_VALUES.nights}`
    );
    expect(room.querySelectorAll('ht-amenity-list li').length).toBe(13);
  });

  it('F-08 AC-1: shows the booking card for the customer and for the desk, the desk’s with the client and the phone', () => {
    const cards = [...element.querySelectorAll('ht-booking-card article')];
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelector('figure')).not.toBeNull();
    expect(cards[1].querySelector('figure')).toBeNull();
    expect(cards[1].textContent).toContain(`${CARD_SAMPLE_TEXT.client} ${CARD_SAMPLE_TEXT.guest}`);
    expect(cards[1].textContent).toContain(CARD_SAMPLE_TEXT.phone);
  });
});
