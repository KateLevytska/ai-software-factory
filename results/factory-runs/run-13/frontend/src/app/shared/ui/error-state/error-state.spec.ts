import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ErrorState } from './error-state';

@Component({
  imports: [ErrorState],
  template: `
    <ht-error-state>
      <span slot="title">Не вдалося завантажити</span>
      Перевірте з'єднання й повторіть спробу.
      <button slot="action" type="button">Повторити</button>
    </ht-error-state>
  `,
})
class Host {}

describe('ErrorState', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it("F-10 AC-1: draws the template's section: an alert with the warning icon in the danger colour, a heading, the hint and the retry", () => {
    const section = element.querySelector('ht-error-state > section') as HTMLElement;
    expect(section.getAttribute('role')).toBe('alert');
    expect(section.className).toBe(
      'flex flex-col items-center gap-3 glass-card px-6 py-10 text-center on-glass'
    );
    const icon = section.querySelector('ht-icon') as HTMLElement;
    expect(icon.className).toContain('text-danger');
    expect(icon.querySelector('svg use')?.getAttribute('href')).toBe(
      '/brand/icons/exclamation-triangle.svg#icon'
    );
    expect(section.querySelector('h2')?.textContent?.trim()).toBe('Не вдалося завантажити');
    expect(section.querySelector('p')?.textContent?.trim()).toBe(
      "Перевірте з'єднання й повторіть спробу."
    );
    expect(section.querySelector('button')?.textContent?.trim()).toBe('Повторити');
  });

  it('F-10 AC-1: the host has no box of its own, so the section is its only content', () => {
    const host = element.querySelector('ht-error-state') as HTMLElement;
    expect(host.classList.contains('contents')).toBe(true);
    expect(host.children).toHaveLength(1);
  });
});
