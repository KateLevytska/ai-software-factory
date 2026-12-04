import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { FIELD_STATES } from '../../models/design-system.constants';
import { FieldsGallery } from './fields-gallery';

describe('FieldsGallery', () => {
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [FieldsGallery] }).compileComponents();
    const fixture = TestBed.createComponent(FieldsGallery);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-03 AC-1: has a section headed by each tag: ht-text-field, ht-password-field, ht-text-area', () => {
    const headings = Array.from(element.querySelectorAll('h2')).map(h2 => h2.textContent);
    expect(headings).toEqual(['ht-text-field', 'ht-password-field', 'ht-text-area']);
  });

  it('F-03 AC-1: shows each field in focus, with the focus colour and ring drawn on its input', () => {
    for (const tag of ['ht-text-field', 'ht-password-field', 'ht-text-area']) {
      const cells = Array.from(element.querySelectorAll(`ht-gallery-cell:has(> ${tag})`));
      const names = cells.map(cell => cell.querySelector('h3')?.textContent);
      expect(names).toEqual(FIELD_STATES.map(state => state.id));
      const focused = cells.filter(cell => cell.className.includes('border-focus'));
      expect(focused).toHaveLength(1);
      expect(focused[0].querySelector('h3')?.textContent).toBe('focus');
      expect(focused[0].className).toContain('outline-focus');
    }
  });

  it('F-03 AC-1: shows each field in its empty, filled, error and disabled state', () => {
    for (const tag of ['ht-text-field', 'ht-password-field', 'ht-text-area']) {
      const roots = Array.from(element.querySelectorAll(`${tag} > div.group`));
      expect(roots).toHaveLength(FIELD_STATES.length);
      expect(roots.filter(root => root.getAttribute('aria-invalid') === 'true')).toHaveLength(1);
      expect(roots.filter(root => root.getAttribute('aria-disabled') === 'true')).toHaveLength(1);
    }
  });

  it('F-03 AC-2: the error state shows its error line, linked to its field', () => {
    for (const tag of ['ht-text-field', 'ht-password-field', 'ht-text-area']) {
      const invalid = element.querySelector(`${tag} > div.group[aria-invalid="true"]`);
      const line = invalid?.querySelector('[role="alert"]');
      expect(line?.textContent?.trim()).not.toBe('');
      const control = invalid?.querySelector('input, textarea');
      expect(control?.getAttribute('aria-describedby')).toBe(line?.id);
    }
  });

  it('F-03 AC-1: each field keeps its accessible name', () => {
    const names = Array.from(element.querySelectorAll('input, textarea')).map(control =>
      control.getAttribute('aria-label')
    );
    expect(names).toHaveLength(FIELD_STATES.length * 3);
    expect(names.every(Boolean)).toBe(true);
  });
});
