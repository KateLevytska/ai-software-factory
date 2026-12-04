import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { PROFILE_FORM_TEXT } from '../../models/profile-form.constants';
import type { ProfileFormModel } from '../../models/profile-form.model';
import { ProfileForm } from './profile-form';

const CURRENT: ProfileFormModel = {
  firstName: 'Олена',
  lastName: 'Іваненко',
  phone: '+380501234567',
};
const FIELD_NAMES: Record<keyof ProfileFormModel, string> = {
  firstName: ACCOUNT_FIELD_TEXT.firstName,
  lastName: ACCOUNT_FIELD_TEXT.lastName,
  phone: PROFILE_FORM_TEXT.phone,
};

describe('ProfileForm', () => {
  let fixture: ComponentFixture<ProfileForm>;
  let element: HTMLElement;
  let emitted: ProfileFormModel[];

  const findInput = (field: keyof ProfileFormModel) =>
    element.querySelector(`input[aria-label="${FIELD_NAMES[field]}"]`) as HTMLInputElement;
  const findSubmit = () => element.querySelector('button[type="submit"]') as HTMLButtonElement;
  const type = async (field: keyof ProfileFormModel, value: string) => {
    findInput(field).value = value;
    findInput(field).dispatchEvent(new Event('input'));
    findInput(field).dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };
  const submitForm = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  const readErrors = () =>
    Array.from(element.querySelectorAll('p[role="alert"]'))
      .map(alert => alert.textContent?.trim())
      .filter(Boolean);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ProfileForm] }).compileComponents();
    fixture = TestBed.createComponent(ProfileForm);
    element = fixture.nativeElement;
    emitted = [];
    fixture.componentInstance.submitted.subscribe(value => emitted.push(value));
    fixture.componentRef.setInput('initialValue', CURRENT);
    await fixture.whenStable();
  });

  it('F-23 AC-2: opens with the current values and emits the three together on «Зберегти»', async () => {
    expect(findInput('firstName').value).toBe('Олена');
    expect(findInput('phone').value).toBe('+380501234567');
    await type('firstName', 'Марія');
    await submitForm();
    expect(emitted).toEqual([{ ...CURRENT, firstName: 'Марія' }]);
  });

  it('F-23 AC-2: shows a name and a phone outside their format at the field, disables the action and emits nothing', async () => {
    await type('firstName', '12');
    await type('phone', '0501234567');
    expect(readErrors()).toEqual([
      ACCOUNT_ERROR_TEXT[AccountErrorKind.FirstNameFormat],
      ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat],
    ]);
    expect(findSubmit().disabled).toBe(true);
    await submitForm();
    expect(emitted).toEqual([]);
  });

  it('F-23 AC-2: lets the phone stay empty', async () => {
    await type('phone', '');
    await submitForm();
    expect(emitted).toEqual([{ ...CURRENT, phone: '' }]);
  });

  it('F-23 AC-2: is busy and disabled while the request runs, so a second press sends nothing', async () => {
    fixture.componentRef.setInput('pending', true);
    await fixture.whenStable();
    expect(findSubmit().disabled).toBe(true);
    expect(findSubmit().getAttribute('aria-busy')).toBe('true');
  });

  it('F-23 AC-2: shows what the server refused at its field until the value changes', async () => {
    fixture.componentRef.setInput('refusals', {
      phone: {
        sentValue: '+380501234567',
        error: {
          kind: AccountErrorKind.PhoneFormat,
          message: ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat],
        },
      },
    });
    await type('phone', '+380501234567');
    expect(readErrors()).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat]]);
    await type('phone', '+380671234567');
    expect(readErrors()).toEqual([]);
  });

  it('F-23 AC-4: asks the page to open the password dialog from the password row, without submitting', async () => {
    let asked = 0;
    fixture.componentInstance.passwordChangeRequested.subscribe(() => asked++);
    (element.querySelector('button[aria-label="Змінити пароль"]') as HTMLButtonElement).click();
    expect(asked).toBe(1);
    expect(emitted).toEqual([]);
  });
});
