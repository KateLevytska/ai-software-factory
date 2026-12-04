import { describe, it, expect } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PercentWidthDirective } from './percent-width.directive';

@Component({
  imports: [PercentWidthDirective],
  template: `<div [htPercentWidth]="share()"></div>`,
})
class Host {
  readonly share = signal(60);
}

describe('PercentWidthDirective', () => {
  it('F-12 AC-3: gives the element the share it is told and follows it as it grows', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const bar = (fixture.nativeElement as HTMLElement).querySelector('div') as HTMLElement;
    expect(bar.style.width).toBe('60%');

    fixture.componentInstance.share.set(100);
    await fixture.whenStable();

    expect(bar.style.width).toBe('100%');
  });
});
