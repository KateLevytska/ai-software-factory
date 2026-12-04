import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { RoomOfferCard } from './room-offer-card';

describe('RoomOfferCard', () => {
  let fixture: ComponentFixture<RoomOfferCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RoomOfferCard] }).compileComponents();
    fixture = TestBed.createComponent(RoomOfferCard);
    const [offer] = toRoomOffers(
      buildRoomPage([buildRoomOffer({ name: 'Сімейний люкс' })]),
      PRODUCT_CONFIG.identity.locale
    ).items;
    fixture.componentRef.setInput('offer', offer);
  });

  it('F-26 AC-2: shows the room by its name, category, facts and both prices', async () => {
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent.replace(/\s+/g, ' ');
    expect(fixture.nativeElement.querySelector('h3')?.textContent.trim()).toBe('Сімейний люкс');
    expect(text).toContain('Двомісний');
    expect(text).toContain('2 гості');
    expect(text).toContain('3 ночі');
    expect(text).toContain('9 600');
  });
});
