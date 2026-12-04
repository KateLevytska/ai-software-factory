import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { UserMenuPanelVariant } from '@shared/models/user-menu-panel-variant.enum';
import { UserMenuPanel } from './user-menu-panel';

describe('UserMenuPanel', () => {
  let fixture: ComponentFixture<UserMenuPanel>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserMenuPanel],
      providers: [provideRouter([{ path: 'profile', children: [] }])],
    }).compileComponents();
    fixture = TestBed.createComponent(UserMenuPanel);
    fixture.componentRef.setInput('fullName', 'Марія Коваль');
    fixture.componentRef.setInput('role', 'Адміністратор');
    fixture.componentRef.setInput('email', 'maria@hotel.ua');
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-07 AC-1: the default variant is the framed menu — the name with the role in brackets, the e-mail, the profile and sign-out', () => {
    const frame = element.querySelector('[role="menu"]') as HTMLElement;
    for (const name of ['w-72', 'border', 'bg-canvas', 'on-canvas', 'shadow-lg'])
      expect(frame.classList.contains(name)).toBe(true);
    expect(frame.querySelector('p')?.textContent?.trim()).toBe('Марія Коваль (Адміністратор)');
    expect(frame.textContent).toContain('maria@hotel.ua');
    const items = [...frame.querySelectorAll('[role="menuitem"]')];
    expect(items.map(item => item.tagName)).toEqual(['A', 'BUTTON']);
    expect(items.map(item => item.textContent?.trim())).toEqual([
      MENU_TEXT.profile,
      MENU_TEXT.signOut,
    ]);
    expect(items[0].getAttribute('href')).toBe('/profile');
  });

  it('F-07 AC-1: the inline variant is the same content without a frame, a named group', async () => {
    fixture.componentRef.setInput('variant', UserMenuPanelVariant.Inline);
    await fixture.whenStable();
    const group = element.querySelector('[role="group"]') as HTMLElement;
    expect(group.getAttribute('aria-label')).toBe(MENU_TEXT.account);
    expect(element.querySelector('[role="menu"]')).toBeNull();
    expect(group.classList.contains('shadow-lg')).toBe(false);
    expect(group.querySelector('p')?.textContent?.trim()).toBe('Марія Коваль (Адміністратор)');
    expect(group.querySelectorAll('a, button')).toHaveLength(2);
  });

  it('F-07 AC-2: the profile link and sign-out each say so, so the menu can close', () => {
    const opened: string[] = [];
    fixture.componentInstance.profileOpened.subscribe(() => opened.push('profile'));
    fixture.componentInstance.signOutRequested.subscribe(() => opened.push('sign-out'));

    element.querySelector<HTMLAnchorElement>('a')?.click();
    element.querySelector<HTMLButtonElement>('button')?.click();

    expect(opened).toEqual(['profile', 'sign-out']);
  });
});
