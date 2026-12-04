import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { FIELD_STATES } from '../../models/design-system.constants';
import { ChoicesGallery } from './choices-gallery';

const TAGS = ['ht-select-field', 'ht-multiselect-field', 'ht-date-range-field'];
/** The closed states, then the open ones: the select has `open`, `search` and `search-plain`, the others `open`. */
const OPEN_CELLS: Record<string, number> = {
  'ht-select-field': 4,
  'ht-multiselect-field': 1,
  'ht-date-range-field': 1,
};

describe('ChoicesGallery', () => {
  let fixture: ComponentFixture<ChoicesGallery>;
  let element: HTMLElement;
  const findCellNames = (tag: string) =>
    Array.from(element.querySelectorAll(`ht-gallery-cell:has(${tag})`)).map(cell =>
      cell.firstElementChild?.textContent?.trim()
    );

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [ChoicesGallery] }).compileComponents();
    fixture = TestBed.createComponent(ChoicesGallery);
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-04 AC-1: has a section headed by each tag: select, multiselect and date range', () => {
    const headings = Array.from(element.querySelectorAll('h2')).map(h2 => h2.textContent);
    expect(headings).toEqual(TAGS);
  });

  it('F-04 AC-1: shows each field in its empty, filled, error and disabled state, and in each open variant of its template', () => {
    for (const tag of TAGS) {
      const roots = Array.from(element.querySelectorAll(`${tag} > div.group`));
      expect(roots).toHaveLength(FIELD_STATES.length + (OPEN_CELLS[tag] ?? 0));
      expect(roots.filter(root => root.getAttribute('aria-invalid') === 'true')).toHaveLength(1);
      expect(roots.filter(root => root.getAttribute('aria-disabled') === 'true')).toHaveLength(1);
    }
    expect(findCellNames('ht-select-field').slice(FIELD_STATES.length)).toEqual([
      'open',
      'search',
      'search-plain',
      'search-empty',
    ]);
    expect(findCellNames('ht-multiselect-field').slice(FIELD_STATES.length)).toEqual(['open']);
    expect(findCellNames('ht-date-range-field').slice(FIELD_STATES.length)).toEqual(['open']);
  });

  it('F-04 AC-1: draws one cell of each field in focus, with the focus colour and ring', () => {
    for (const tag of TAGS) {
      const focused = Array.from(element.querySelectorAll(`ht-gallery-cell:has(${tag})`)).filter(
        cell => cell.className.includes('border-focus')
      );
      expect(focused).toHaveLength(1);
      expect(focused[0]?.className).toContain('outline-focus');
      expect(focused[0]?.querySelector('h3')?.textContent).toBe('focus');
    }
  });

  it('F-04 AC-1: the open calendar strikes through the days before the sample’s limit beside its chosen ends and range', () => {
    const panel = element.querySelector('ht-date-range-field [role="dialog"]') as HTMLElement;
    const struck = Array.from(panel.querySelectorAll<HTMLElement>('span[data-date]'))
      .filter(day => day.getAttribute('aria-disabled') === 'true')
      .map(day => Number(day.textContent));
    expect(struck).toEqual([1]);
    const chosen = Array.from(panel.querySelectorAll<HTMLElement>('span[data-date]'))
      .filter(day => day.getAttribute('aria-selected') === 'true')
      .map(day => Number(day.textContent));
    expect(chosen).toEqual([10, 13]);
    expect(panel.querySelectorAll('span[data-in-range]')).toHaveLength(2);
  });

  it('F-04 AC-1: the open multiselect has no header row: its panel is the options only', () => {
    const openCell = Array.from(
      element.querySelectorAll('ht-gallery-cell:has(ht-multiselect-field)')
    ).find(cell => cell.querySelector('h3')?.textContent === 'open');
    expect(openCell?.querySelector('[role="listbox"]')).not.toBeNull();
    expect(openCell?.querySelector('[data-pc-section="header"]')).toBeNull();
  });

  it('F-04 AC-1: the open variants are open: the lists with their options, the calendar with its panel', () => {
    const countExpanded = (tag: string) =>
      element.querySelectorAll(`${tag} [role="combobox"][aria-expanded="true"]`).length;
    expect(countExpanded('ht-select-field')).toBe(OPEN_CELLS['ht-select-field']);
    expect(countExpanded('ht-multiselect-field')).toBe(OPEN_CELLS['ht-multiselect-field']);
    expect(element.querySelectorAll('ht-date-range-field [role="dialog"]')).toHaveLength(1);
    expect(document.body.querySelectorAll('[role="listbox"]').length).toBeGreaterThanOrEqual(
      OPEN_CELLS['ht-select-field'] ?? 0
    );
  });

  it('F-04 AC-4: each open list lies in its own cell, under its field, in the flow, so it never flips over what is above', () => {
    const cells = Array.from(element.querySelectorAll('ht-gallery-cell')).filter(
      cell =>
        cell.querySelector('h3')?.textContent === 'open' ||
        cell.querySelector('h3')?.textContent?.startsWith('search')
    );
    const lists = cells.filter(cell => cell.querySelector('[role="listbox"]') !== null);
    expect(lists).toHaveLength(
      OPEN_CELLS['ht-select-field']! + OPEN_CELLS['ht-multiselect-field']!
    );
    for (const cell of lists) {
      const frame = cell.querySelector('div.group') as HTMLElement;
      const overlay = cell
        .querySelector('[role="listbox"]')
        ?.closest('div[data-pc-section="root"]');
      expect((overlay as HTMLElement).style.position).toBe('static');
      expect(frame.contains(overlay as Node)).toBe(true);
    }
  });

  it('F-04 AC-1: the select also shows its search variants, over a list with headings and without', () => {
    expect(element.querySelector('[aria-label="Місто або готель"]')).not.toBeNull();
    expect(element.querySelector('[aria-label="Часовий пояс"]')).not.toBeNull();
    const headings = Array.from(document.body.querySelectorAll('li[role="presentation"]')).map(
      heading => heading.textContent?.trim()
    );
    expect(headings).toEqual(['Міста', 'Готелі']);
  });

  it('F-04 AC-1: the search-empty cell shows the one line «Нічого не знайдено», not a group heading', () => {
    const cell = Array.from(element.querySelectorAll('ht-gallery-cell')).find(
      candidate => candidate.firstElementChild?.textContent?.trim() === 'search-empty'
    );
    const lines = Array.from(document.body.querySelectorAll('li[aria-disabled="true"]'));
    expect(cell?.querySelector('[aria-label="Пошук міста або готелю"]')).not.toBeNull();
    expect(lines.map(line => line.textContent?.trim())).toEqual(['Нічого не знайдено']);
    expect(lines[0]?.className).not.toContain('font-semibold');
  });

  it('F-04 AC-1: the filled fields show their value in the template’s words', () => {
    expect(element.textContent).toContain('Двомісний');
    expect(element.textContent).toContain('Wi-Fi, Паркінг');
    const dates = Array.from(
      element.querySelectorAll<HTMLInputElement>('input[aria-haspopup="dialog"]')
    );
    expect(dates.map(input => input.value).filter(Boolean)).toHaveLength(
      FIELD_STATES.filter(state => state.filled).length + 1
    );
  });

  it('F-04 AC-2: every field of the gallery keeps its accessible name', () => {
    const names = Array.from(
      element.querySelectorAll('[role="combobox"], input[aria-haspopup="dialog"]')
    ).map(control => control.getAttribute('aria-label'));
    expect(names.every(Boolean)).toBe(true);
    expect(names.length).toBeGreaterThanOrEqual(FIELD_STATES.length * 3);
  });
});
