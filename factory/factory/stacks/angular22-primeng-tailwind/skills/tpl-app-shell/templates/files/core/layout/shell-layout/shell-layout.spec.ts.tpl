import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ShellLayout } from './shell-layout';

describe('ShellLayout', () => {
  it('frames the page with the header and the footer', async () => {
    await TestBed.configureTestingModule({
      imports: [ShellLayout],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(ShellLayout);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('header')).not.toBeNull();
    expect(element.querySelector('main router-outlet')).not.toBeNull();
    // The routed page fills the main down to the footer (DEF-DS-05).
    expect(element.querySelector('main')?.classList.contains('page-outlet')).toBe(true);
    expect(element.querySelector('footer')).not.toBeNull();
  });
});
