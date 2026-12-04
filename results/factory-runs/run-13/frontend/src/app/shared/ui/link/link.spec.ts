import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Link } from './link';

@Component({ template: '<p>Сторінка</p>' })
class Target {}

@Component({
  imports: [Link],
  template: `<ht-link [link]="['/', 'register']">Зареєструватися</ht-link>`,
})
class Host {}

describe('Link', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'register', component: Target }])],
    }).compileComponents();
  });

  it("F-14 AC-1: draws the template's link: an `a` with its words, the link colour, underlined, one control high", async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const anchor = (fixture.nativeElement as HTMLElement).querySelector('a') as HTMLAnchorElement;
    expect(anchor.textContent?.trim()).toBe('Зареєструватися');
    for (const name of ['min-h-control', 'text-link', 'underline', 'font-semibold'])
      expect(anchor.classList.contains(name)).toBe(true);
    expect(anchor.getAttribute('href')).toBe('/register');
  });

  it('F-14 AC-1: opens the route of the app on a click, and the host has no box of its own', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    (element.querySelector('a') as HTMLAnchorElement).click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/register');
    expect(element.querySelector('ht-link')?.classList.contains('contents')).toBe(true);
  });
});
