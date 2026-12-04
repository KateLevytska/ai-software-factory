import type { Booking } from '../core/api/models';
import { render } from '../../testing/render';
import { BookingCard } from './booking-card';

const BOOKING: Booking = {
  id: 7,
  reference: 'YC-000007',
  status: 'rejected',
  scope: 'cancelled',
  rejectionReason: 'Ремонт у номері',
  checkIn: '2026-12-22',
  checkOut: '2026-12-25',
  nights: 3,
  guests: 2,
  pricePerNight: 2200,
  totalPrice: 6600,
  createdAt: '2026-12-02T10:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
  createdByHotel: false,
  changeDeadline: '2026-12-21T12:00:00.000Z',
  hotel: { id: 1, name: 'Ратуша', city: 'Львів', address: 'пл. Ринок, 1', timeZone: 'Europe/Kyiv', today: '2026-12-02', photoUrl: null },
  room: { id: 3, number: '101', name: 'Стандарт', category: 'standard', capacity: 2 },
  guest: { kind: 'visitor', customerId: null, name: 'Петро Дзвінок', phone: '+380501112233', email: null },
  review: null,
  actions: { canChange: false, canCancel: false },
};

describe('BookingCard', () => {
  it('shows the state, the reason of a rejection and the price with units', async () => {
    const { element } = await render(BookingCard, { booking: BOOKING });
    const text = element.textContent!.replace(/\s+/g, ' ');
    expect(element.querySelector('[data-testid="status"]')?.textContent).toContain('Відхилено');
    expect(element.querySelector('[data-testid="rejection-reason"]')?.textContent).toContain('Ремонт у номері');
    expect(text).toContain('2 гості');
    expect(text).toContain('За 3 ночі');
    expect(text).toContain('Ратуша');
  });

  it('shows the desk whom the booking is for', async () => {
    const { element } = await render(BookingCard, { booking: BOOKING, view: 'desk' });
    expect(element.querySelector('[data-testid="booking-guest"]')?.textContent).toContain('Петро Дзвінок');
    expect(element.textContent).toContain('Гість без облікового запису');
  });
});
