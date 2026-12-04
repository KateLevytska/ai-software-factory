import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CascadeForm } from './cascade-form';

@Component({
  imports: [CascadeForm],
  template: `
    <ht-cascade-form>
      <p>step</p>
      <i slot="summary">9 600</i>
      <i slot="notice">notice</i>
      <b slot="back">Назад</b>
      <b slot="actions">Змінити</b>
    </ht-cascade-form>
  `,
})
class Host {}

describe('CascadeForm', () => {
  it('F-26 AC-2: puts the steps in the main column and the price, notice and actions in the aside', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const aside = element.querySelector('aside');
    expect(element.querySelector('section > div')?.textContent).toContain('step');
    expect(aside?.querySelector('h2')?.textContent.trim()).toBe('Нова вартість');
    expect(aside?.textContent).toContain('9 600');
    expect(aside?.textContent).toContain('notice');
    expect(aside?.textContent).toContain('Назад');
    expect(aside?.textContent).toContain('Змінити');
  });
});
