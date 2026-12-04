import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormActions } from './form-actions';

@Component({
  imports: [FormActions],
  template: `
    <ht-form-actions>
      <button type="button">Назад</button>
      <button type="submit">Зберегти</button>
    </ht-form-actions>
  `,
})
class Host {}

describe('FormActions', () => {
  it('F-34 AC-3: holds the buttons in order in the template’s box and has no box of its own', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const box = element.querySelector('ht-form-actions > div');

    expect(box?.className).toBe(
      'flex flex-col-reverse gap-3 glass-card p-4 on-glass sm:flex-row sm:justify-end'
    );
    expect(
      Array.from(box?.querySelectorAll('button') ?? []).map(button => button.textContent)
    ).toEqual(['Назад', 'Зберегти']);
    expect(element.querySelector('ht-form-actions')?.classList.contains('contents')).toBe(true);
  });
});
