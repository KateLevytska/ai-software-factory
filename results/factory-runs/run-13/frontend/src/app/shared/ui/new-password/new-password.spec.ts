import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { PasswordStrength } from '@shared/ui/password-strength/password-strength';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { validatePassword } from '@shared/validators/password.validator';
import { validatePasswordConfirmation } from '@shared/validators/password-confirmation.validator';
import { NewPassword } from './new-password';

@Component({
  imports: [NewPassword, PasswordStrength],
  template: `<ht-new-password
    [password]="passwords.password"
    [confirmation]="passwords.confirmation"
  >
    @if (model().password !== '') {
      <ht-password-strength slot="strength" [password]="model().password" />
    }
  </ht-new-password>`,
})
class Host {
  readonly model = signal({ password: '', confirmation: '' });
  readonly passwords = form(this.model, path => {
    validatePassword(path.password);
    validatePasswordConfirmation(path.confirmation, path.password);
  });
}

describe('NewPassword', () => {
  let host: Host;
  let element: HTMLElement;
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const type = async (name: string, value: string, leave = false) => {
    const input = element.querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    if (leave) input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };
  const listRequirements = () =>
    Array.from(element.querySelectorAll('ht-password-requirements li')).map(line =>
      line.hasAttribute('data-met')
    );

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-16 AC-1 @BKG-AUTH-003: lists the requirements from the start, with none met, and shows no meter yet', () => {
    expect(listRequirements()).toEqual([false, false, false, false, false]);
    expect(element.querySelector('ht-password-strength')).toBeNull();
  });

  it('F-16 AC-2 @BKG-AUTH-003: marks each requirement met as the password is typed', async () => {
    await type(ACCOUNT_FIELD_TEXT.password, 'Hotel#2026');
    expect(listRequirements().every(Boolean)).toBe(true);
  });

  it('F-16 AC-2: a weak password is marked by the requirements it misses, with its error under the field once left', async () => {
    await type(ACCOUNT_FIELD_TEXT.password, 'password1', true);
    expect(listRequirements()).toEqual([false, true, true, false, true]);
    expect(host.passwords.password().errors()[0].kind).toBe(AccountErrorKind.PasswordRequirements);
    expect(element.querySelector('p[role="alert"]')?.textContent).toContain('Пароль');
  });

  it('F-16 AC-2: a different confirmation shows «Паролі не збігаються» under the confirmation', async () => {
    await type(ACCOUNT_FIELD_TEXT.password, 'Hotel#2026');
    await type(ACCOUNT_FIELD_TEXT.confirmPassword, 'Hotel#2027', true);
    const alerts = element.querySelectorAll('p[role="alert"]');
    expect(alerts[1].textContent).toContain('не збігаються');
  });

  it('F-16 AC-1: the meter the screen projects lies between the password and its requirements, the confirmation field carries mt-3 on its own root', async () => {
    await type(ACCOUNT_FIELD_TEXT.password, 'Hotel#2026');
    const column = element.querySelector('ht-new-password > div') as HTMLElement;
    expect(Array.from(column.children).map(part => part.tagName.toLowerCase())).toEqual([
      'ht-password-field',
      'ht-password-strength',
      'ht-password-requirements',
      'ht-password-field',
    ]);
    expect(element.querySelector('ht-password-strength [role="meter"]')).not.toBeNull();
    const confirmation = column.lastElementChild?.querySelector('div.group') as HTMLElement;
    expect(confirmation.classList.contains('mt-3')).toBe(true);
  });
});
