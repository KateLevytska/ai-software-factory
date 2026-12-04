import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect } from 'vitest';
import { SegmentedField } from './segmented-field';

@Component({
  imports: [FormField, SegmentedField],
  template: `
    <ht-segmented-field [formField]="kindForm.kind" label="Для кого" firstValue="A" secondValue="B">
      <span slot="first">Перший</span>
      <span slot="second">Другий</span>
    </ht-segmented-field>
  `,
})
class Host {
  readonly model = signal({ kind: 'A' });
  readonly kindForm = form(this.model);
}

describe('SegmentedField', () => {
  async function open() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const findButtons = (): HTMLButtonElement[] =>
      Array.from(fixture.nativeElement.querySelectorAll('button'));
    return { fixture, findButtons };
  }

  it('F-32 AC-1: marks the chosen button as pressed and the other as not', async () => {
    const { findButtons } = await open();
    expect(findButtons().map(button => button.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
    ]);
    expect(findButtons().map(button => button.textContent?.trim())).toEqual(['Перший', 'Другий']);
  });

  it('F-32 AC-1: choosing the second button sets the form value and moves the pressed mark', async () => {
    const { fixture, findButtons } = await open();
    findButtons()[1]!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.model().kind).toBe('B');
    expect(findButtons().map(button => button.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
    ]);
  });

  it('F-32 AC-1: names the group for screen readers', async () => {
    const { fixture } = await open();
    expect(fixture.nativeElement.querySelector('[role=group]').getAttribute('aria-label')).toBe(
      'Для кого'
    );
  });
});
