import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { RoomFeature } from '@shared/api/generated/api-models';
import { toOfferView } from '../../utils/to-offer-view.util';
import { HOTEL_DETAILS_TEXT } from '../../models/hotel-details.constants';
import { RoomOfferCard } from './room-offer-card';

const OFFER = toOfferView({
  roomId: 'r-1',
  hotelId: 'h-1',
  name: 'Стандарт 101',
  category: 'Стандарт',
  description: 'Тихий номер',
  rooms: 1,
  capacity: 2,
  areaM2: 22,
  features: [RoomFeature.Tv],
  photos: [],
  pricePerNight: '1200.00',
  nights: 2,
  totalPrice: '2400.00',
  currency: 'UAH',
});

describe('RoomOfferCard', () => {
  it('F-06 AC-2: shows the room, its features, both prices and opens its details @BKG-RES-001', async () => {
    await TestBed.configureTestingModule({ imports: [RoomOfferCard] }).compileComponents();
    const fixture = TestBed.createComponent(RoomOfferCard);
    fixture.componentRef.setInput('offer', OFFER);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain('Стандарт 101');
    expect(element.textContent).toContain('Телевізор');
    expect(element.textContent).toContain(OFFER.perNight);
    expect(element.textContent).toContain(OFFER.forStay);
    let opened = false;
    fixture.componentInstance.opened.subscribe(() => (opened = true));
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.includes(HOTEL_DETAILS_TEXT.details))
      ?.click();
    expect(opened).toBe(true);
  });
});
