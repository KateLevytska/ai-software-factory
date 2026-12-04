import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MotionDuration } from './motion-duration';

@Component({
  imports: [MotionDuration],
  template: `<p [__prefix__MotionDuration]="300">Fade</p>`,
})
class Host {}

describe('MotionDuration', () => {
  it('gives its element the animation and the transition duration', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const style = fixture.nativeElement.querySelector('p').style;
    expect(style.animationDuration).toBe('300ms');
    expect(style.transitionDuration).toBe('300ms');
  });
});
