import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NavLink } from './nav-link';

@Component({
  imports: [NavLink],
  template: `<ht-nav-link [link]="link()">Готелі</ht-nav-link>`,
})
class Host {
  readonly link = signal<readonly string[]>(['/', 'hotels']);
}

describe('NavLink', () => {
  let fixture: ComponentFixture<Host>;
  let anchor: HTMLAnchorElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'hotels', children: [] },
          { path: 'hotels/:id', children: [] },
          { path: 'other', children: [] },
        ]),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    anchor = (fixture.nativeElement as HTMLElement).querySelector('a') as HTMLAnchorElement;
  });

  it('F-07 AC-1: is the template’s link — an `a` of the control’s height with a bottom edge, its words the content', () => {
    expect(anchor.textContent?.trim()).toBe('Готелі');
    expect(anchor.getAttribute('href')).toBe('/hotels');
    for (const name of ['inline-flex', 'h-control', 'border-b-2', 'border-transparent', 'px-3'])
      expect(anchor.classList.contains(name)).toBe(true);
    expect(anchor.classList.contains('aria-[current=page]:border-primary')).toBe(true);
    expect(fixture.nativeElement.querySelector('ht-nav-link').classList.contains('contents')).toBe(
      true
    );
  });

  it('F-07 AC-1: marks only the current page with aria-current="page"', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/other');
    await fixture.whenStable();
    expect(anchor.hasAttribute('aria-current')).toBe(false);

    await router.navigateByUrl('/hotels');
    await fixture.whenStable();
    expect(anchor.getAttribute('aria-current')).toBe('page');
  });

  it('F-19 AC-2: stays the current page while the address carries a search — the query is ignored', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/hotels?city=Lviv&guests=2');
    await fixture.whenStable();
    expect(anchor.getAttribute('aria-current')).toBe('page');

    await router.navigateByUrl('/hotels/h-1');
    await fixture.whenStable();
    expect(anchor.hasAttribute('aria-current')).toBe(false);
  });
});
