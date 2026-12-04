import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthLayout } from './auth-layout';
import { BRAND_CONFIG } from '@core/config/brand.config';

describe('AuthLayout', () => {
  let fixture: ComponentFixture<AuthLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthLayout],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(AuthLayout);
    fixture.componentRef.setInput('eyebrow', 'Welcome back');
    fixture.componentRef.setInput('heading', 'Sign in');
    await fixture.whenStable();
  });

  it('shows the eyebrow and the heading', () => {
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('p')?.textContent?.trim()).toBe('Welcome back');
    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Sign in');
  });

  it('links the logo to the home page, named by the logo whose alt is the product name', () => {
    const link: HTMLAnchorElement | null = fixture.nativeElement.querySelector('header a');
    expect(link?.getAttribute('href')).toBe('/');
    expect(link?.querySelector('img')?.getAttribute('alt')).toBe(BRAND_CONFIG.productName);
    expect(link?.hasAttribute('aria-label')).toBe(false);
  });

  it('shows the brand photo as a decorative image', () => {
    const photo: HTMLImageElement | null = fixture.nativeElement.querySelector('img[fill]');
    expect(photo?.getAttribute('src')).toBe(BRAND_CONFIG.authPhotoSrc);
    expect(photo?.getAttribute('alt')).toBe('');
  });

  it('shows the product name instead of the logo when the logo does not load', async () => {
    fixture.nativeElement.querySelector('header img')?.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('header span')?.textContent?.trim()).toBe(
      BRAND_CONFIG.productName
    );
  });
});
