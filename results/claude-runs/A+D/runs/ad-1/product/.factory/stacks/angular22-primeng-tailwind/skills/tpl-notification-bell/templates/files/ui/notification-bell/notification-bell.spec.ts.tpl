import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationBell } from './notification-bell';
import { NotificationBellTexts } from '../../models/notification-bell-texts.model';
import { NotificationItem } from '../../models/notification-item.model';

const TEXTS: NotificationBellTexts = {
  button: unread => `Сповіщення, непрочитаних: ${unread}`,
  heading: 'Сповіщення',
  empty: 'Немає нових сповіщень',
  readAll: 'Позначити всі прочитаними',
  more: 'Показати ще',
  unread: 'Непрочитане',
};
const REJECTED: NotificationItem = {
  id: '7',
  title: 'Бронювання відхилено',
  details: 'Forest Lodge · 12–15 грудня',
  reason: 'Номер на ремонті',
  time: '2 год тому',
  unread: true,
};

@Component({
  imports: [NotificationBell],
  template: `<__prefix__-notification-bell
    [unreadCount]="unread()"
    [items]="items()"
    [texts]="texts"
    (opened)="openings.set(openings() + 1)"
    (selected)="chosen.set($event)"
    (readAll)="unread.set(0)"
  />`,
})
class Host {
  readonly unread = signal(12);
  readonly items = signal<NotificationItem[]>([REJECTED]);
  readonly texts = TEXTS;
  readonly openings = signal(0);
  readonly chosen = signal<NotificationItem | null>(null);
}

describe('NotificationBell', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;
  const findBell = () => element.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]');
  const openList = async () => {
    findBell()?.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('says the unread count in its name and caps the badge', () => {
    expect(findBell()?.getAttribute('aria-label')).toBe('Сповіщення, непрочитаних: 12');
    expect(findBell()?.textContent?.trim()).toBe('9+');
  });

  it('shows no badge without unread notifications', async () => {
    fixture.componentInstance.unread.set(0);
    await fixture.whenStable();
    expect(findBell()?.textContent?.trim()).toBe('');
  });

  it('opens the list, asks for it and marks the unread items', async () => {
    await openList();
    expect(fixture.componentInstance.openings()).toBe(1);
    expect(document.body.textContent).toContain('Бронювання відхилено');
    expect(document.body.textContent).toContain('Номер на ремонті');
    expect(document.body.textContent).toContain('Непрочитане');
  });

  it('hands the chosen notification to the shell', async () => {
    await openList();
    const item = Array.from(document.querySelectorAll<HTMLButtonElement>('li button')).find(button =>
      button.textContent?.includes('Бронювання відхилено')
    );
    item?.click();
    expect(fixture.componentInstance.chosen()?.id).toBe('7');
  });

  it('says so when there is nothing to show', async () => {
    fixture.componentInstance.items.set([]);
    await openList();
    expect(document.body.textContent).toContain('Немає нових сповіщень');
  });
});
