import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotificationItemVariant } from '@shared/models/notification-item-variant.enum';
import { NotificationItem } from './notification-item';

@Component({
  imports: [NotificationItem],
  template: `
    <ul>
      <ht-notification-item
        [variant]="variant"
        [link]="['/', 'profile']"
        [queryParams]="{ bookingId: 'b-1' }"
        (opened)="pressed = pressed + 1"
      >
        <span slot="title">Бронювання підтверджено</span>
        Forest Lodge · 10 груд. – 13 груд.
        <span slot="time">5 хв тому</span>
      </ht-notification-item>
    </ul>
  `,
})
class Host {
  variant = NotificationItemVariant.Unread;
  pressed = 0;
}

describe('NotificationItem', () => {
  let host: Host;
  let element: HTMLElement;

  async function render(variant: NotificationItemVariant) {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.variant = variant;
    await fixture.whenStable();
    host = fixture.componentInstance;
    element = fixture.nativeElement;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([{ path: 'profile', children: [] }])],
    });
  });

  it('F-28 AC-2: an unread row says its type, the hotel and dates and the time, with a dot and a bold title', async () => {
    await render(NotificationItemVariant.Unread);
    const row = element.querySelector('li') as HTMLElement;
    expect(row.textContent).toContain('Бронювання підтверджено');
    expect(row.textContent).toContain('Forest Lodge · 10 груд. – 13 груд.');
    expect(row.textContent).toContain('5 хв тому');
    expect(row.querySelector('.bg-primary.rounded-badge')).not.toBeNull();
    expect(row.querySelector('.font-semibold')?.textContent).toContain('Бронювання підтверджено');
    expect(row.querySelector('.sr-only')?.textContent).toBe('Непрочитане.');
  });

  it('F-28 AC-3: the row is a link to the booking and says it was pressed', async () => {
    await render(NotificationItemVariant.Unread);
    const link = element.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/profile?bookingId=b-1');
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    expect(host.pressed).toBe(1);
  });

  it('F-28 AC-2: a read row has no dot and no bold title', async () => {
    await render(NotificationItemVariant.Default);
    expect(element.querySelector('.bg-primary')).toBeNull();
    expect(element.querySelector('.font-semibold')).toBeNull();
    expect(element.querySelector('.sr-only')).toBeNull();
  });

  it('F-28 AC-2: the skeleton row is hidden from assistive technology and has no link', async () => {
    await render(NotificationItemVariant.Skeleton);
    expect(element.querySelector('li')?.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('a')).toBeNull();
  });
});
