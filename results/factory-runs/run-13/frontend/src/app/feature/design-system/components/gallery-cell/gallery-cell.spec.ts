import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { GalleryCell } from './gallery-cell';

describe('GalleryCell', () => {
  it('F-03 AC-1: names the variant in an h3 above the component it holds', async () => {
    const fixture = TestBed.createComponent(GalleryCell);
    fixture.componentRef.setInput('name', 'error');
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('h3')?.textContent).toBe('error');
    expect(element.firstElementChild?.tagName).toBe('H3');
  });
});
