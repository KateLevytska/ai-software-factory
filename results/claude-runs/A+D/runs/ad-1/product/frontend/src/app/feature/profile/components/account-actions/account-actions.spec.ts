import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PROFILE_TEXT } from '../../models/profile.constants';
import { AccountActions } from './account-actions';

describe('AccountActions', () => {
  it('F-07 AC-5: offers the password and e-mail changes and the pending confirmation @DEF-ACC-12', async () => {
    await TestBed.configureTestingModule({
      imports: [AccountActions],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(AccountActions);
    fixture.componentRef.setInput('emailConfirmed', false);
    let asked = 0;
    fixture.componentInstance.passwordRequested.subscribe(() => asked++);
    fixture.componentInstance.emailRequested.subscribe(() => asked++);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('a[href="/confirm-email"]')?.textContent).toContain(
      PROFILE_TEXT.confirmEmail
    );
    element.querySelectorAll('button').forEach(button => button.click());
    expect(asked).toBe(2);
  });
});
