import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BaseTextControl } from './base-text-control';
import { TEXT_CONTROL_TEXT } from './base-text-control.constants';

@Component({ selector: 'ht-probe-field', template: '' })
class ProbeField extends BaseTextControl {
  readonly shownIds = this.ids;
  readonly shownText = this.errorText;
  readonly shownInvalid = this.isInvalid;
  readonly shownDescribedBy = this.describedBy;
  readonly read = (event: Event) => this.onInput(event);
}

function createProbe(inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(ProbeField);
  fixture.componentRef.setInput('label', 'Коментар');
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  return fixture.componentInstance;
}

describe('BaseTextControl', () => {
  it('F-03 AC-2: shows no error before the field is touched, whatever the errors', () => {
    const probe = createProbe({ errors: [{ kind: 'x', message: 'Вкажіть значення' }] });
    expect(probe.shownText()).toBeNull();
    expect(probe.shownInvalid()).toBe(false);
  });

  it('F-03 AC-2: once touched shows the first error’s own words, and a fallback that says what to do when it has none', () => {
    const withWords = createProbe({
      touched: true,
      errors: [{ kind: 'x', message: 'Вкажіть значення' }],
    });
    expect(withWords.shownText()).toBe('Вкажіть значення');
    const withoutWords = createProbe({ touched: true, errors: [{ kind: 'x' }] });
    expect(withoutWords.shownText()).toBe(TEXT_CONTROL_TEXT.invalid);
    expect(withoutWords.shownInvalid()).toBe(true);
  });

  it('F-03 AC-2: aria-describedby names the error while it shows, else the hint, else nothing', () => {
    const hinted = createProbe({ hint: 'наприклад, Олена' });
    expect(hinted.shownDescribedBy()).toBe(hinted.shownIds.hint);
    const failed = createProbe({
      hint: 'наприклад, Олена',
      touched: true,
      errors: [{ kind: 'x', message: 'Вкажіть значення' }],
    });
    expect(failed.shownDescribedBy()).toBe(failed.shownIds.error);
    expect(createProbe().shownDescribedBy()).toBeNull();
  });

  it('F-14 AC-2: a change of the typed text sets the value and touches the field at once, without waiting for the field to be left', () => {
    const probe = createProbe();
    let touches = 0;
    probe.touch.subscribe(() => touches++);
    const input = document.createElement('input');
    input.addEventListener('input', event => probe.read(event));
    input.value = 'guest@hotel';
    input.dispatchEvent(new Event('input'));
    expect(probe.value()).toBe('guest@hotel');
    expect(touches).toBe(1);
  });

  it('F-03 AC-1: every field has ids of its own, so two fields never share a label or a message', () => {
    const [first, second] = [createProbe(), createProbe()];
    expect(first.shownIds.input).not.toBe(second.shownIds.input);
    expect(first.shownIds.hint).not.toBe(first.shownIds.error);
  });
});
