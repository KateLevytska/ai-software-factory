import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { CodeStep } from './code-step';

const DIGITS = PRODUCT_CONFIG.accounts.confirmationCodeDigits;

@Component({
  imports: [CodeStep],
  template: `
    <ht-code-step
      label="Код із листа"
      hint="Код надіслано на olena@mail.com"
      (resendRequested)="resent = resent + 1"
    >
      <p slot="notice">Сповіщення</p>
      <button slot="action" type="submit">Підтвердити</button>
    </ht-code-step>
  `,
})
class Host {
  resent = 0;
}

describe('CodeStep', () => {
  let element: HTMLElement;
  let host: Host;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-16 AC-4: holds the notice, the boxes of the code, the action and the resend, in the design’s order', () => {
    const column = element.querySelector('div.group') as HTMLElement;
    const parts = Array.from(column.children).map(part => part.tagName.toLowerCase());
    expect(parts).toEqual(['p', 'ht-code-field', 'button', 'ht-code-resend']);
    expect(element.querySelectorAll('ht-code-field input')).toHaveLength(DIGITS);
  });

  it('F-16 AC-4: names the e-mail the code went to under the boxes', () => {
    expect(element.querySelector('ht-code-field p')?.textContent).toContain('olena@mail.com');
  });

  it('F-16 AC-4: tells the page when a new code is asked for', () => {
    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    expect(host.resent).toBe(1);
  });
});
