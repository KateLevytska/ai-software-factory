import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ResultsToolbar } from './results-toolbar';

@Component({
  imports: [ResultsToolbar],
  template: `<__prefix__-results-toolbar heading="Знайдено 24 готелі">
    <button toolbarFilters type="button">Фільтри</button>
    <select toolbarSort aria-label="Сортування"></select>
  </__prefix__-results-toolbar>`,
})
class Host {}

describe('ResultsToolbar', () => {
  it('reads out the count and keeps the filters and the sort', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const heading = element.querySelector('h2');
    expect(heading?.textContent?.trim()).toBe('Знайдено 24 готелі');
    expect(heading?.getAttribute('aria-live')).toBe('polite');
    expect(element.querySelector('[toolbarFilters]')?.textContent).toBe('Фільтри');
    expect(element.querySelector('[toolbarSort]')).not.toBeNull();
  });
});
