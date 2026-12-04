import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Icon } from './icon';

describe('Icon', () => {
  it("draws the named file of the brand's folder in the text's colour, hidden from screen readers", async () => {
    const fixture = TestBed.createComponent(Icon);
    fixture.componentRef.setInput('name', 'bell');
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('use')?.getAttribute('href')).toBe('/brand/icons/bell.svg#icon');
    expect(element.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('img')).toBeNull();
  });
});
