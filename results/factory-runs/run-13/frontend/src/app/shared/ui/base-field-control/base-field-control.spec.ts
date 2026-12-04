import { describe, it, expect } from 'vitest';
import { Component, model } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TEXT_CONTROL_TEXT } from '@shared/ui/base-text-control/base-text-control.constants';
import { BaseFieldControl } from './base-field-control';

@Component({ selector: 'ht-probe-choice', template: '' })
class ProbeChoice extends BaseFieldControl<string[]> {
  readonly value = model<string[]>([]);
  readonly shownText = this.errorText;
  readonly shownDescribedBy = this.describedBy;
  readonly shownIds = this.ids;
}

function createProbe(inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(ProbeChoice);
  fixture.componentRef.setInput('label', 'Зручності');
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  return fixture.componentInstance;
}

describe('BaseFieldControl', () => {
  it('F-04 AC-1: holds a value of any type for the field it is extended by', () => {
    const probe = createProbe();
    probe.value.set(['wifi']);
    expect(probe.value()).toEqual(['wifi']);
  });

  it('F-04 AC-1: shows an error only once touched, and says what to do when it has no words', () => {
    const errors = [{ kind: 'required' }];
    expect(createProbe({ errors }).shownText()).toBeNull();
    expect(createProbe({ errors, touched: true }).shownText()).toBe(TEXT_CONTROL_TEXT.invalid);
  });

  it('F-04 AC-1: links the field to its error while there is one, else to its hint', () => {
    const hinted = createProbe({ hint: 'Оберіть зі списку' });
    expect(hinted.shownDescribedBy()).toBe(hinted.shownIds.hint);
    const failed = createProbe({
      hint: 'Оберіть зі списку',
      touched: true,
      errors: [{ kind: 'required', message: 'Оберіть значення зі списку' }],
    });
    expect(failed.shownDescribedBy()).toBe(failed.shownIds.error);
  });
});
