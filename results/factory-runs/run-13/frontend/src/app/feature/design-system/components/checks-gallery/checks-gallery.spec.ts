import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ChecksGallery } from './checks-gallery';

describe('ChecksGallery', () => {
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ChecksGallery] }).compileComponents();
    const fixture = TestBed.createComponent(ChecksGallery);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-05 AC-1: shows a section for each of the three components, headed by its tag', () => {
    const headings = [...element.querySelectorAll('h2')].map(heading =>
      heading.textContent?.trim()
    );
    expect(headings).toEqual(['ht-checkbox', 'ht-password-requirements', 'ht-password-strength']);
  });

  it('F-05 AC-1: shows the checkbox unchecked, checked, in focus and disabled', () => {
    const boxes = [...element.querySelectorAll('ht-checkbox input')] as HTMLInputElement[];
    expect(boxes.map(box => box.checked)).toEqual([false, true, false, false]);
    expect(boxes.map(box => box.disabled)).toEqual([false, false, false, true]);
  });

  it('F-05 AC-3: shows the requirements met none, some and all, and the strength weak, medium, strong', () => {
    const met = [...element.querySelectorAll('ht-password-requirements ul')].map(
      list => list.querySelectorAll('li[data-met]').length
    );
    expect(met).toEqual([0, 3, 5]);
    const words = [...element.querySelectorAll('ht-password-strength strong')].map(
      word => word.textContent
    );
    expect(words).toEqual(['Слабкий', 'Середній', 'Сильний']);
  });
});
