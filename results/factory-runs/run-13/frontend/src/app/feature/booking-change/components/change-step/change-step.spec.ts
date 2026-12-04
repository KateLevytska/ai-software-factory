import { describe, it, expect } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { StepVariant } from '@shared/models/step-variant.enum';
import type { ChangeStepWords } from '@shared/models/change-step-words.model';
import { ChangeStepView } from './change-step';

@Component({
  imports: [ChangeStepView],
  template: `
    <ht-change-step
      [number]="3"
      [words]="words"
      [variant]="variant()"
      value="Forest Lodge"
      (reopened)="reopened = reopened + 1"
      ><i class="fields">fields</i></ht-change-step
    >
  `,
})
class Host {
  readonly words: ChangeStepWords = {
    title: 'Готель',
    waits: 'Відкриється, коли ви оберете гостей і дати',
    changeName: 'Змінити готель',
  };
  readonly variant = signal(StepVariant.Open);
  reopened = 0;
}

describe('ChangeStepView', () => {
  const show = async (variant: StepVariant) => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.variant.set(variant);
    await fixture.whenStable();
    return fixture;
  };

  it('F-26 AC-2: an open step numbers itself and shows its fields', async () => {
    const element: HTMLElement = (await show(StepVariant.Open)).nativeElement;
    expect(element.querySelector('h3')?.textContent.trim()).toBe('Готель');
    expect(element.textContent).toContain('3');
    expect(element.querySelector('.fields')).not.toBeNull();
    expect(element.querySelector('button')).toBeNull();
  });

  it('F-26 AC-2: a done step shows its value and a «Змінити» that names the step and reopens it', async () => {
    const fixture = await show(StepVariant.Done);
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('p')?.textContent.trim()).toBe('Forest Lodge');
    expect(element.querySelector('.fields')).toBeNull();
    const button = element.querySelector('button');
    expect(button?.getAttribute('aria-label')).toBe('Змінити готель');
    button?.click();
    expect(fixture.componentInstance.reopened).toBe(1);
  });

  it('F-26 AC-2: a closed step says what it waits for', async () => {
    const element: HTMLElement = (await show(StepVariant.Closed)).nativeElement;
    expect(element.textContent).toContain('Відкриється, коли ви оберете гостей і дати');
  });
});
