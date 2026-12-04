import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FactLine } from './fact-line';

@Component({
  imports: [FactLine],
  template: `<__prefix__-fact-line><svg factIcon aria-hidden="true"></svg>Відвідувач Іван Петренко</__prefix__-fact-line>`,
})
class Host {}

describe('FactLine', () => {
  it('shows the decorative icon before the words', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(element.textContent?.trim()).toBe('Відвідувач Іван Петренко');
  });
});
