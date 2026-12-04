import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormSection } from './form-section';

@Component({
  imports: [FormSection],
  template: `
    <ht-form-section>
      <span slot="title">Назва й місце</span>
      <p>Поле</p>
    </ht-form-section>
  `,
})
class Host {}

describe('FormSection', () => {
  it('F-34 AC-1: puts the title slot in the h2 and the fields in the grid under it', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelector('section > h2')?.textContent).toBe('Назва й місце');
    expect(element.querySelector('section > div > p')?.textContent).toBe('Поле');
  });

  it("F-34 AC-1: draws the template's classes and has no box of its own", async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelector('section')?.className).toBe(
      'flex flex-col gap-4 glass-card p-4 on-glass sm:p-6'
    );
    expect(element.querySelector('section > div')?.className).toBe(
      'grid grid-cols-1 items-start gap-x-4 gap-y-1 sm:grid-cols-2'
    );
    expect(element.querySelector('ht-form-section')?.classList.contains('contents')).toBe(true);
  });
});
