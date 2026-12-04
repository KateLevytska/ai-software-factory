import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ReviewLeft } from './review-left';

describe('ReviewLeft', () => {
  it('F-27 AC-1: says the review was left, as text and not as a control', async () => {
    const fixture = TestBed.createComponent(ReviewLeft);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Відгук залишено');
    expect(element.querySelector('button, a')).toBeNull();
  });
});
