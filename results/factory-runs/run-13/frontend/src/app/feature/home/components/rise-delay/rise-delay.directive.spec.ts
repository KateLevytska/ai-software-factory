import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RiseDelayDirective } from './rise-delay.directive';

@Component({
  imports: [RiseDelayDirective],
  template: `<span [htRiseDelay]="120">a</span>`,
})
class Host {}

describe('RiseDelayDirective', () => {
  it('F-20 AC-3: sets the element’s animation delay to its milliseconds', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const span = (fixture.nativeElement as HTMLElement).querySelector('span') as HTMLElement;
    expect(span.style.animationDelay).toBe('120ms');
  });
});
