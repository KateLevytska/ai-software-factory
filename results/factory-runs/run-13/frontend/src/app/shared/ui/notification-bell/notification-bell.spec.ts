import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NOTIFICATION_BELL_CLASS, NOTIFICATION_BELL_TEXT } from './notification-bell.constants';
import { NotificationBell } from './notification-bell';

describe('NotificationBell', () => {
  let fixture: ComponentFixture<NotificationBell>;
  let element: HTMLElement;

  const readButton = (): HTMLButtonElement => element.querySelector('button') as HTMLButtonElement;
  const readName = (): string => readButton().textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const setCount = async (count: number | null): Promise<void> => {
    fixture.componentRef.setInput('unreadCount', count);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [NotificationBell] }).compileComponents();
    fixture = TestBed.createComponent(NotificationBell);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-13 AC-1: is the template’s button — the bell icon, the template’s classes, a dialog popup', () => {
    const button = readButton();

    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    // Prettier sorts the classes: the set is the template's, not its order.
    expect([...button.classList].sort()).toEqual(NOTIFICATION_BELL_CLASS.split(' ').sort());
    expect(button.querySelector('ht-icon')?.getAttribute('name')).toBe('bell');
  });

  it('F-13 AC-1: with unread notifications the count is a badge on the corner and the name reads as one sentence', async () => {
    await setCount(3);

    const badge = readButton().querySelector('ht-badge span') as HTMLElement;
    expect(badge.textContent?.trim()).toBe('3');
    expect(badge.classList.contains('bg-primary')).toBe(true);
    expect(badge.classList.contains('absolute')).toBe(true);
    expect(readName()).toBe('Сповіщення, непрочитаних: 3');
  });

  it('F-13 AC-1: with nothing unread there is no badge and the hidden words say so', async () => {
    await setCount(0);

    expect(readButton().querySelector('ht-badge')).toBeNull();
    expect(readName()).toBe(NOTIFICATION_BELL_TEXT.noneUnread);
  });

  it('F-13 AC-1: while the count is not known there is no badge and the name is just «Сповіщення»', async () => {
    await setCount(null);

    expect(readButton().querySelector('ht-badge')).toBeNull();
    expect(readName()).toBe(NOTIFICATION_BELL_TEXT.title);
  });

  it('F-13 AC-3: tells whether its panel is open with aria-expanded', async () => {
    expect(readButton().getAttribute('aria-expanded')).toBe('false');

    fixture.componentRef.setInput('expanded', true);
    await fixture.whenStable();

    expect(readButton().getAttribute('aria-expanded')).toBe('true');
  });

  it('F-13 AC-3: a press of the button (a native button, so Enter and Space press it too) hands its event to the screen to open the panel', () => {
    const pressed: Event[] = [];
    fixture.componentInstance.pressed.subscribe(event => pressed.push(event));

    readButton().click();

    expect(pressed).toHaveLength(1);
    expect(pressed[0].type).toBe('click');
  });
});
