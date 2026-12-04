import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BaseTextControl } from './base-text-control';
import { TEXT_CONTROL_TEXT } from './base-text-control.constants';

/** The smallest control on the base: it shows what the base computes. */
@Component({
  selector: 'ht-probe-control',
  template: `<p>{{ describedBy() }}</p>
    @for (message of messages(); track message) {
      <span>{{ message }}</span>
    }`,
})
class ProbeControl extends BaseTextControl {}

describe('BaseTextControl', () => {
  let fixture: ComponentFixture<ProbeControl>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ProbeControl] }).compileComponents();
    fixture = TestBed.createComponent(ProbeControl);
    fixture.componentRef.setInput('label', 'E-mail');
    fixture.componentRef.setInput('errors', [{ kind: 'pattern' }]);
  });

  it('shows no error before the field is touched', async () => {
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('span')).toBeNull();
  });

  it('shows the fallback text for an error without a message once touched', async () => {
    fixture.componentRef.setInput('touched', true);
    fixture.componentRef.setInput('hint', 'name@domain.ua');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('span')?.textContent).toBe(
      TEXT_CONTROL_TEXT.invalid
    );
    expect(fixture.nativeElement.querySelector('p')?.textContent).toMatch(/-hint .+-error$/);
  });
});
