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

  it('F-03 AC-1: an icon with a label is read by its words, one without only decorates', async () => {
    const fixture = TestBed.createComponent(Icon);
    fixture.componentRef.setInput('name', 'bell');
    fixture.componentRef.setInput('label', 'Сповіщення');
    await fixture.whenStable();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg');
    expect(svg?.getAttribute('role')).toBe('img');
    expect(svg?.getAttribute('aria-label')).toBe('Сповіщення');
    expect(svg?.hasAttribute('aria-hidden')).toBe(false);
  });

  it('F-12 AC-3: its default size is of no weight, so the size a screen gives it (size-16 of a template, size-6) wins', async () => {
    const fixture = TestBed.createComponent(Icon);
    fixture.componentRef.setInput('name', 'bell');
    await fixture.whenStable();
    const classes = (fixture.nativeElement as HTMLElement).classList;

    expect(classes.contains('[:where(&)]:size-[1em]')).toBe(true);
    expect(classes.contains('size-[1em]')).toBe(false);
  });
});
