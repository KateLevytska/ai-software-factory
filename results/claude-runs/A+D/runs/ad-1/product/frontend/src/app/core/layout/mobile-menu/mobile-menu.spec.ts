import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LAYOUT_TEXT, NAV_ITEMS } from '../layout.constants';
import { MobileMenu } from './mobile-menu';
import { UserRole } from '@core/auth/user-role.enum';

const USER = {
  firstName: 'Olena',
  lastName: 'Koval',
  email: 'olena@hotel.ua',
  role: UserRole.Customer,
  roleLabel: 'Customer',
};

describe('MobileMenu', () => {
  let fixture: ComponentFixture<MobileMenu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MobileMenu],
      // A route for every link, so choosing an item navigates instead of failing (NG04002).
      providers: [provideRouter([{ path: '**', children: [] }])],
    }).compileComponents();
    fixture = TestBed.createComponent(MobileMenu);
    fixture.componentRef.setInput('navItems', NAV_ITEMS);
    fixture.componentRef.setInput('open', true);
    await fixture.whenStable();
  });

  const readPage = (): string => document.body.textContent ?? '';

  it('offers sign-in to a guest', () => {
    expect(readPage()).toContain(LAYOUT_TEXT.signIn);
    expect(readPage()).not.toContain(LAYOUT_TEXT.signOut);
  });

  it('shows the signed-in user with the profile and sign-out', async () => {
    fixture.componentRef.setInput('user', USER);
    await fixture.whenStable();
    expect(readPage()).toContain('Olena Koval (Customer)');
    expect(readPage()).toContain(LAYOUT_TEXT.profile);
    expect(readPage()).toContain(LAYOUT_TEXT.signOut);
  });

  it('closes when a menu item is chosen', async () => {
    document.body.querySelector<HTMLAnchorElement>('nav a')?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(false);
  });
});
