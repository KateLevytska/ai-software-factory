import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { PinnedStep } from './pinned-step';

describe('PinnedStep', () => {
  it('F-31 AC-2: shows the fixed value under its heading with «Закріплено» and nothing to change @BKG-DESK-001', async () => {
    const fixture = TestBed.createComponent(PinnedStep);
    fixture.componentRef.setInput('title', 'Готель');
    fixture.componentRef.setInput('value', 'Forest Lodge');
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('h3')?.textContent.trim()).toBe('Готель');
    expect(element.textContent).toContain('Forest Lodge');
    expect(element.textContent).toContain('Закріплено');
    expect(element.querySelector('button')).toBeNull();
  });
});
