import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { FOOTER_TEXT } from './footer.constants';
import { Footer } from './footer';

describe('Footer', () => {
  let fixture: ComponentFixture<Footer>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(Footer);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-06 AC-1: is the template’s footer: the surface classes, the logo link home and the copyright with the year and the product name', () => {
    const footer = element.querySelector('footer') as HTMLElement;
    for (const name of ['border-t', 'border-border', 'surface-footer', 'on-footer'])
      expect(footer.classList.contains(name)).toBe(true);
    expect(element.querySelector('a[href="/"] img')?.getAttribute('alt')).toBe(
      BRAND_CONFIG.productName
    );
    expect(element.querySelector('p')?.textContent?.trim()).toBe(
      `© ${new Date().getFullYear()} ${BRAND_CONFIG.productName}. ${FOOTER_TEXT.rights}`
    );
  });

  it('F-06 AC-1: has no box of its own, so the footer is the root drawn in the page', () => {
    expect(element.classList.contains('contents')).toBe(true);
    expect(element.firstElementChild?.tagName).toBe('FOOTER');
  });
});
