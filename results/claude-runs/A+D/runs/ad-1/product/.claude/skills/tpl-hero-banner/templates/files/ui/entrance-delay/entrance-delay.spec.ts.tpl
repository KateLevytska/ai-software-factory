import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EntranceDelay } from './entrance-delay';

@Component({
  imports: [EntranceDelay],
  template: `<p class="animate-fade-up" [__prefix__EntranceDelay]="1800">Lead</p>`,
})
class Host {}

describe('EntranceDelay', () => {
  it('delays the entrance animation of its element', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('p').style.animationDelay).toBe('1800ms');
  });
});
