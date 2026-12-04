import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { AccountGallery } from './account-gallery';

describe('AccountGallery', () => {
  let fixture: ComponentFixture<AccountGallery>;
  let element: HTMLElement;

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [AccountGallery] }).compileComponents();
    fixture = TestBed.createComponent(AccountGallery);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-16 AC-1: shows a section for each of the four components, headed by its tag', () => {
    expect(
      [...element.querySelectorAll('h2[id^="gallery-section-"]')].map(heading =>
        heading.textContent?.trim()
      )
    ).toEqual(['ht-code-resend', 'ht-code-step', 'ht-name-fields', 'ht-new-password']);
  });

  it('F-16 AC-4: shows the code step empty, with the reason of a refused code and with a notice', () => {
    const steps = [...element.querySelectorAll('ht-code-step')];
    expect(steps).toHaveLength(3);
    expect(steps[0].querySelectorAll('ht-code-field input')).toHaveLength(
      PRODUCT_CONFIG.accounts.confirmationCodeDigits
    );
    expect(steps[1].querySelector('p[role="alert"]')?.textContent).toBe(
      ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]
    );
    expect(steps[2].querySelector('ht-alert [role="status"]')?.textContent).toContain(
      'olena@mail.com'
    );
  });

  it('F-16 AC-2: shows the names with the first name refused, the passwords weak and different', () => {
    const alerts = [...element.querySelectorAll('ht-name-fields p[role="alert"]')].map(
      alert => alert.textContent
    );
    expect(alerts.filter(Boolean)).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.FirstNameFormat]);
    const passwordAlerts = [...element.querySelectorAll('ht-new-password p[role="alert"]')].map(
      alert => alert.textContent
    );
    expect(passwordAlerts).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordRequirements]);
    expect(passwordAlerts).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordMismatch]);
    expect(element.querySelectorAll('ht-password-strength')).toHaveLength(2);
  });
});
