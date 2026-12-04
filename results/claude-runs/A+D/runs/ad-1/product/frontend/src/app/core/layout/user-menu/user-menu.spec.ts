import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LAYOUT_TEXT } from '../layout.constants';
import { UserMenu } from './user-menu';
import { UserRole } from '@core/auth/user-role.enum';

const USER = {
  firstName: 'Olena',
  lastName: 'Koval',
  email: 'olena@hotel.ua',
  role: UserRole.Customer,
  roleLabel: 'Customer',
};

describe('UserMenu', () => {
  let fixture: ComponentFixture<UserMenu>;
  let host: HTMLElement;
  let trigger: HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserMenu],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(UserMenu);
    fixture.componentRef.setInput('user', USER);
    await fixture.whenStable();
    host = fixture.nativeElement;
    trigger = host.querySelector('button')!;
  });

  it('is a closed button named for the account', () => {
    expect(trigger.getAttribute('aria-label')).toBe(LAYOUT_TEXT.userMenu);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(host.textContent).not.toContain(USER.email);
  });

  it('opens on hover, keeps open on the click that follows and closes when the pointer leaves', async () => {
    host.dispatchEvent(new MouseEvent('mouseenter'));
    await fixture.whenStable();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    trigger.click();
    await fixture.whenStable();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    host.dispatchEvent(new MouseEvent('mouseleave'));
    await fixture.whenStable();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens on a click with the name, role and e-mail', async () => {
    trigger.click();
    await fixture.whenStable();
    expect(host.textContent).toContain('Olena Koval (Customer)');
    expect(host.textContent).toContain(USER.email);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('opens on a click and closes on Escape, back on the button', async () => {
    trigger.click();
    await fixture.whenStable();
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  it('links to the profile and signs out', async () => {
    let signedOut = false;
    fixture.componentInstance.signedOut.subscribe(() => (signedOut = true));
    trigger.click();
    await fixture.whenStable();
    expect(host.querySelector('a')?.getAttribute('href')).toBe('/profile');
    Array.from(host.querySelectorAll('button')).at(-1)?.click();
    expect(signedOut).toBe(true);
  });
});
