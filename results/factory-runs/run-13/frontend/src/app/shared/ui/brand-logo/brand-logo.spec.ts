import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { BrandLogo } from './brand-logo';

/** A page for the routes the logo is clicked on. */
@Component({ template: '' })
class Page {}

describe('BrandLogo', () => {
  let fixture: ComponentFixture<BrandLogo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrandLogo],
      providers: [
        provideRouter([
          { path: '', component: Page },
          { path: 'hotels', component: Page },
        ]),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(BrandLogo);
    await fixture.whenStable();
  });

  it('links to the home page, named by the logo whose alt is the product name (as the mockup)', () => {
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    expect(link.getAttribute('href')).toBe('/');
    expect(link.querySelector('img')?.getAttribute('alt')).toBe(BRAND_CONFIG.productName);
    expect(link.hasAttribute('aria-label')).toBe(false);
  });

  it('F-07 AC-1: adds the classes a screen gives it to the link, after its own, since its host has no box', async () => {
    fixture.componentRef.setInput('class', 'shrink-0');
    await fixture.whenStable();

    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    for (const name of ['inline-flex', 'h-control', 'items-center', 'shrink-0'])
      expect(link.classList.contains(name)).toBe(true);
  });

  it('leads home from another page when clicked (run-6: the href read / and the click stayed put)', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/hotels');
    fixture.nativeElement.querySelector('a').click();
    await fixture.whenStable();
    expect(router.url).toBe('/');
  });

  it('shows the product name when the logo does not load', async () => {
    fixture.nativeElement.querySelector('img').dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('span')?.textContent?.trim()).toBe(
      BRAND_CONFIG.productName
    );
  });
});
