import { describe, it, expect } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RoomFeature } from '@shared/api/generated/api-models';
import { HOTEL_DETAILS_TEXT } from '../../models/hotel-details.constants';
import { toOfferView } from '../../utils/to-offer-view.util';
import { RoomDialog } from './room-dialog';

const OFFER = toOfferView({
  roomId: 'r-1',
  hotelId: 'h-1',
  name: 'Люкс 310',
  category: 'Люкс',
  description: 'Дві кімнати',
  rooms: 2,
  capacity: 4,
  areaM2: 48,
  features: [RoomFeature.Balcony],
  photos: [],
  pricePerNight: '4800.00',
  nights: 1,
  totalPrice: '4800.00',
  currency: 'UAH',
});

async function open(inputs: Record<string, unknown>): Promise<ComponentFixture<RoomDialog>> {
  await TestBed.configureTestingModule({
    imports: [RoomDialog],
    providers: [provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(RoomDialog);
  fixture.componentRef.setInput('offer', OFFER);
  fixture.componentRef.setInput('visible', true);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
  return fixture;
}

describe('RoomDialog', () => {
  it('F-06 AC-2: shows the room in full with both prices and Book @BKG-RES-001', async () => {
    await open({});
    expect(document.body.textContent).toContain('Дві кімнати');
    expect(document.body.textContent).toContain('Балкон');
    expect(document.body.textContent).toContain(OFFER.forStay);
    expect(document.body.textContent).toContain(HOTEL_DETAILS_TEXT.book);
  });

  it('F-06 AC-3: a visitor sees the room and Book asks them to sign in @BKG-RES-001', async () => {
    const fixture = await open({ signedIn: false });
    let asked = 0;
    fixture.componentInstance.signInRequested.subscribe(() => asked++);
    expect(document.body.textContent).toContain('Дві кімнати');
    [...document.querySelectorAll<HTMLButtonElement>('.p-dialog button')]
      .find(button => button.textContent?.trim() === HOTEL_DETAILS_TEXT.book)
      ?.click();
    expect(asked).toBe(1);
  });

  it('F-06 AC-4: after the booking it links to My bookings; staff cannot book', async () => {
    await open({ done: true });
    expect(document.body.textContent).toContain(HOTEL_DETAILS_TEXT.myBookings);
    TestBed.resetTestingModule();
    document.body.innerHTML = '';
    await open({ canBook: false });
    expect(document.body.textContent).toContain(HOTEL_DETAILS_TEXT.onlyGuests);
  });
});
