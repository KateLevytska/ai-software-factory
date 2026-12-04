import { describe, it, expect } from 'vitest';
import { UserRole } from '@core/auth/user-role.enum';
import { BookingTab, NotificationType } from '@shared/api/generated/api-models';
import { buildNotification } from '../testing/build-notification';
import { buildNotificationTarget } from './build-notification-target.util';

describe('buildNotificationTarget', () => {
  it("F-28 AC-3: a customer's notification opens the booking's details on /profile, on the tab that lists it @BKG-AUTH-001", () => {
    const confirmed = buildNotificationTarget(buildNotification(), UserRole.Customer);
    expect(confirmed.link).toEqual(['/', 'profile']);
    expect(confirmed.queryParams).toEqual({ tab: BookingTab.Upcoming, bookingId: 'b-1' });

    const rejected = buildNotification({ type: NotificationType.BookingRejected });
    expect(buildNotificationTarget(rejected, UserRole.Customer).queryParams['tab']).toBe(
      BookingTab.Cancelled
    );
  });

  it("F-28 AC-3: a receptionist's notification opens /reception with the booking's period and its id @BKG-NTF-001", () => {
    const target = buildNotificationTarget(buildNotification(), UserRole.Receptionist);
    expect(target.link).toEqual(['/', 'reception']);
    expect(target.queryParams).toEqual({
      from: '2026-12-10',
      to: '2026-12-13',
      bookingId: 'b-1',
    });
  });
});
