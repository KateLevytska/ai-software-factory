import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { AuthPage } from './auth-page';

@Component({
  imports: [AuthPage],
  template: `<ht-auth-page><section id="column">Колонка</section></ht-auth-page>`,
})
class Host {}

describe('AuthPage', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-14 AC-4: has no header and no footer — the bare page — and the brand photo of the sign-in pages under the scrim', () => {
    expect(element.querySelector('header, footer, ht-header, ht-footer')).toBeNull();
    expect(element.querySelector('main')).not.toBeNull();
    const photo = element.querySelector('ht-photo-backdrop img') as HTMLImageElement;
    expect(photo.getAttribute('alt')).toBe('');
    expect(photo.getAttribute('src')).toContain(BRAND_CONFIG.authPhotoSrc.split('/').pop());
    expect(element.querySelector('.bg-scrim')).not.toBeNull();
  });

  it('F-14 AC-4: leaves no empty frame when the brand photo does not load', async () => {
    const photo = element.querySelector('ht-photo-backdrop img[slot="photo"]') as HTMLImageElement;
    photo.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(element.querySelector('img[slot="photo"]')).toBeNull();
  });

  it("F-14 AC-1: draws the template's frame: the logo of the product linking home on top, the column under it on the right from lg", () => {
    const logo = element.querySelector('ht-brand-logo a') as HTMLAnchorElement;
    expect(logo.getAttribute('href')).toBe('/');
    expect(logo.classList.contains('w-fit')).toBe(true);
    expect(logo.querySelector('img')?.getAttribute('alt')).toBe(BRAND_CONFIG.productName);
    const holder = element.querySelector('#column')?.parentElement as HTMLElement;
    for (const name of ['flex-1', 'flex-col', 'items-center', 'justify-center', 'lg:items-end'])
      expect(holder.classList.contains(name)).toBe(true);
    expect(logo.closest('ht-brand-logo')?.nextElementSibling).toBe(holder);
  });
});
