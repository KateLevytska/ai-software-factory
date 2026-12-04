import { describe, it, expect } from 'vitest';
import { buildNotification, buildNotificationPage } from './build-notification';

describe('buildNotification', () => {
  it('F-28 AC-2: builds an unread notification, and a page counts the unread ones', () => {
    const read = buildNotification({ id: 'n-2', read: true });
    const page = buildNotificationPage([buildNotification(), read]);
    expect(buildNotification().read).toBe(false);
    expect(page.total).toBe(2);
    expect(page.unreadCount).toBe(1);
  });
});
