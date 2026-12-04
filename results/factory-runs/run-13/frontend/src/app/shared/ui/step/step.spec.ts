import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { StepVariant } from '@shared/models/step-variant.enum';
import { Step } from './step';

@Component({
  imports: [Step],
  template: `
    <ht-step [variant]="variant">
      <span slot="number">2</span>
      <span slot="title">Готель</span>
      Forest Lodge
      <button slot="action" type="button">Змінити</button>
    </ht-step>
  `,
})
class Host {
  variant = StepVariant.Open;
}

describe('Step', () => {
  const show = async (variant: StepVariant): Promise<HTMLElement> => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.variant = variant;
    await fixture.whenStable();
    return fixture.nativeElement;
  };

  it('F-26 AC-2: an open step shows its number, heading and fields, and no action', async () => {
    const element = await show(StepVariant.Open);
    expect(element.querySelector('h3')?.textContent.trim()).toBe('Готель');
    expect(element.textContent).toContain('2');
    expect(element.textContent).toContain('Forest Lodge');
    expect(element.querySelector('button')).toBeNull();
    expect(element.querySelector('[aria-disabled]')).toBeNull();
  });

  it('F-26 AC-2: a done step shows its value with its action and a check instead of the number', async () => {
    const element = await show(StepVariant.Done);
    expect(element.querySelector('p')?.textContent.trim()).toBe('Forest Lodge');
    expect(element.querySelector('button')?.textContent.trim()).toBe('Змінити');
    expect(element.querySelector('ht-icon')).not.toBeNull();
  });

  it('F-26 AC-2: a closed step is disabled and offers no action', async () => {
    const element = await show(StepVariant.Closed);
    expect(element.querySelector('section')?.getAttribute('aria-disabled')).toBe('true');
    expect(element.querySelector('button')).toBeNull();
  });
});
