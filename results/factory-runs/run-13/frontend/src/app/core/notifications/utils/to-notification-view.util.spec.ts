import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { UserRole } from '@core/auth/user-role.enum';
import { NotificationType } from '@shared/api/generated/api-models';
import { buildNotification } from '../testing/build-notification';
import type { NotificationContext } from '../models/notification-context.model';
import { toNotificationView } from './to-notification-view.util';

const context: NotificationContext = {
  role: UserRole.Customer,
  now: new Date('2026-12-02T10:05:00.000Z'),
  locale: PRODUCT_CONFIG.identity.locale,
};

describe('toNotificationView', () => {
  it('F-28 AC-2: says the type in words, the hotel, the dates, the time and that it is unread', () => {
    const view = toNotificationView(buildNotification(), context);
    expect(view.title).toBe('Бронювання підтверджено');
    expect(view.details).toBe('Forest Lodge · 10 груд. – 13 груд.');
    expect(view.time).toMatch(/5\s*хв/);
    expect(view.unread).toBe(true);
  });

  it('F-28 AC-2: a rejection shows its reason, and a read one is not unread', () => {
    const view = toNotificationView(
      buildNotification({
        type: NotificationType.BookingRejected,
        reason: 'немає вільних номерів',
        read: true,
      }),
      context
    );
    expect(view.title).toBe('Бронювання відхилено');
    expect(view.details).toContain('Причина: немає вільних номерів');
    expect(view.unread).toBe(false);
  });
});

describe('toNotificationView words by reader', () => {
  const listTitles = (role: UserRole.Customer | UserRole.Receptionist): string[] =>
    [
      NotificationType.BookingCreated,
      NotificationType.BookingChanged,
      NotificationType.BookingCancelled,
    ].map(type => toNotificationView(buildNotification({ type }), { ...context, role }).title);

  it('F-28 AC-2: a customer reads what the front desk did, even for a booking made for them @BKG-NTF-001', () => {
    expect(listTitles(UserRole.Customer)).toEqual([
      'Для вас створено бронювання',
      'Бронювання змінено рецепцією',
      'Бронювання скасовано рецепцією',
    ]);
  });

  it('F-28 AC-2: a receptionist reads what the customer did @BKG-NTF-001', () => {
    expect(listTitles(UserRole.Receptionist)).toEqual([
      'Нове бронювання',
      'Бронювання змінено клієнтом',
      'Бронювання скасовано клієнтом',
    ]);
  });
});
