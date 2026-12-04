import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HeaderSurface } from '../models/header-surface.enum';
import { LAYOUT_CONFIG } from '../layout.config';
import { LAYOUT_TEXT, NAV_ITEMS } from '../layout.constants';
import { AppHeader } from './app-header';
import { UserRole } from '@core/auth/user-role.enum';

const USER = {
  firstName: 'Olena',
  lastName: 'Koval',
  email: 'olena@hotel.ua',
  role: UserRole.Customer,
  roleLabel: 'Customer',
};

@Component({ template: '' })
class Blank {}

describe('AppHeader', () => {
  let fixture: ComponentFixture<AppHeader>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppHeader],
      providers: [provideRouter([{ path: '', component: Blank }])],
    }).compileComponents();
    fixture = TestBed.createComponent(AppHeader);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('shows the menu and offers sign-in to a guest', () => {
    const items = Array.from(element.querySelectorAll('nav a')).map(link =>
      link.textContent?.trim()
    );
    expect(items).toEqual(NAV_ITEMS.filter(item => !item.roles).map(item => item.label));
    expect(element.querySelector('a[href="/login"]')?.textContent?.trim()).toBe(LAYOUT_TEXT.signIn);
  });

  it('shows the user menu instead of sign-in once signed in', async () => {
    fixture.componentRef.setInput('user', USER);
    await fixture.whenStable();
    expect(element.querySelector('a[href="/login"]')).toBeNull();
    expect(element.querySelector(`button[aria-label="${LAYOUT_TEXT.userMenu}"]`)).not.toBeNull();
  });

  it('opens the mobile menu from the menu button', async () => {
    const button = element.querySelector<HTMLButtonElement>(
      `button[aria-label="${LAYOUT_TEXT.openMenu}"]`
    );
    button?.click();
    await fixture.whenStable();
    expect(button?.getAttribute('aria-expanded')).toBe('true');
  });

  it('turns translucent once the page is scrolled', async () => {
    Object.defineProperty(window, 'scrollY', {
      value: LAYOUT_CONFIG.scrolledFromPx + 1,
      configurable: true,
    });
    window.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
    // Angular orders bound classes after the static ones: compare the classes, not the string.
    expect([...(element.querySelector('header')?.classList ?? [])]).toEqual(
      expect.arrayContaining(HeaderSurface.Scrolled.split(' '))
    );
  });
});
