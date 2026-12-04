import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { BrandLogoImage } from './brand-logo-image';

describe('BrandLogoImage', () => {
  let fixture: ComponentFixture<BrandLogoImage>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BrandLogoImage] }).compileComponents();
    fixture = TestBed.createComponent(BrandLogoImage);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-07 AC-1: draws the brand’s logo, 32 px high, whose alt is the product’s name — and no link of its own', () => {
    const logo = element.querySelector('img') as HTMLImageElement;
    expect(logo.getAttribute('alt')).toBe(BRAND_CONFIG.productName);
    expect(logo.getAttribute('src')).toContain(BRAND_CONFIG.logoSrc);
    expect(logo.classList.contains('h-8')).toBe(true);
    expect(logo.classList.contains('w-auto')).toBe(true);
    expect(element.querySelector('a')).toBeNull();
    expect(element.classList.contains('contents')).toBe(true);
  });

  it('F-07 AC-1: shows the product’s name instead of an empty frame when the logo does not load', async () => {
    element.querySelector('img')?.dispatchEvent(new Event('error'));
    await fixture.whenStable();

    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('span')?.textContent?.trim()).toBe(BRAND_CONFIG.productName);
  });
});
