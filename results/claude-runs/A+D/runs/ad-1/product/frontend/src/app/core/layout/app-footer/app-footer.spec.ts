import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { LAYOUT_TEXT } from '../layout.constants';
import { AppFooter } from './app-footer';

describe('AppFooter', () => {
  it('shows the logo and the copyright of the product for this year', async () => {
    await TestBed.configureTestingModule({
      imports: [AppFooter],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(AppFooter);
    await fixture.whenStable();
    const text = fixture.nativeElement.querySelector('p')?.textContent;
    expect(text).toBe(
      `© ${new Date().getFullYear()} ${BRAND_CONFIG.productName}. ${LAYOUT_TEXT.rights}`
    );
    expect(fixture.nativeElement.querySelector('a[href="/"]')).not.toBeNull();
  });
});
