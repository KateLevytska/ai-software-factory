import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { AuthGallery } from './auth-gallery';

describe('AuthGallery', () => {
  let fixture: ComponentFixture<AuthGallery>;
  let element: HTMLElement;

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      imports: [AuthGallery],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(AuthGallery);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-14 AC-1: shows a section for each of the four components, headed by its tag', () => {
    expect(
      [...element.querySelectorAll('h2[id^="gallery-section-"]')].map(heading =>
        heading.textContent?.trim()
      )
    ).toEqual(['ht-link', 'ht-alert', 'ht-auth-form', 'ht-auth-page']);
  });

  it('F-14 AC-1: shows the alert of both variants — a failure announced as an alert, a notice as a status', () => {
    const roles = [...element.querySelectorAll('ht-alert > div')].map(root =>
      root.getAttribute('role')
    );
    expect(roles).toEqual(['alert', 'status']);
    expect(Object.values(AlertVariant)).toHaveLength(roles.length);
  });

  it('F-14 AC-1: shows the sign-in column alone and inside the page with the logo, the page without a header or a footer', () => {
    expect(element.querySelectorAll('ht-auth-form')).toHaveLength(2);
    const page = element.querySelector('ht-auth-page') as HTMLElement;
    expect(page.querySelector('ht-auth-form')).not.toBeNull();
    expect(page.querySelector('ht-brand-logo a')?.getAttribute('href')).toBe('/');
    expect(page.querySelector('ht-header, ht-footer')).toBeNull();
  });
});
