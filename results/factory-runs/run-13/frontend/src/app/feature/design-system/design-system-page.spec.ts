import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { DESIGN_SYSTEM_TEXT } from './models/design-system.constants';
import { DesignSystemPage } from './design-system-page';

describe('DesignSystemPage', () => {
  beforeEach(() => {
    setFakeBrowserApis();
    TestBed.configureTestingModule({ providers: [provideRouter([]), MessageService] });
  });

  it('F-03 AC-4: the gallery lies in the page gutter, like every page: a centred section with side and vertical padding', async () => {
    const fixture = TestBed.createComponent(DesignSystemPage);
    await fixture.whenStable();
    const section = (fixture.nativeElement as HTMLElement).querySelector('section') as HTMLElement;
    for (const name of ['mx-auto', 'w-full', 'max-w-7xl', 'px-4', 'py-8'])
      expect(section.classList.contains(name)).toBe(true);
    expect(section.querySelector('h1')).not.toBeNull();
    expect(section.querySelectorAll('ht-gallery-section')).toHaveLength(73);
  });

  it('F-03 AC-1: has the one h1, then a section of each of the seventy-one components in order', async () => {
    const fixture = TestBed.createComponent(DesignSystemPage);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const h1 = element.querySelectorAll('h1');
    expect(h1).toHaveLength(1);
    expect(h1[0].textContent).toBe(DESIGN_SYSTEM_TEXT.title);
    expect(
      Array.from(element.querySelectorAll('h2[id^="gallery-section-"]')).map(h2 => h2.textContent)
    ).toEqual([
      'ht-icon',
      'ht-button',
      'ht-badge',
      'ht-text-field',
      'ht-password-field',
      'ht-text-area',
      'ht-select-field',
      'ht-multiselect-field',
      'ht-date-range-field',
      'ht-stepper-field',
      'ht-number-field',
      'ht-code-field',
      'ht-rating-field',
      'ht-checkbox',
      'ht-password-requirements',
      'ht-password-strength',
      'ht-footer',
      'ht-page',
      'ht-photo-backdrop',
      'ht-breadcrumbs',
      'ht-photo',
      'ht-header',
      'ht-nav-link',
      'ht-link-button',
      'ht-user-menu',
      'ht-user-menu-panel',
      'ht-mobile-menu',
      'ht-menu',
      'ht-popover',
      'ht-notification-bell',
      'ht-card',
      'ht-score',
      'ht-amenity-list',
      'ht-hotel-card',
      'ht-room-card',
      'ht-booking-card',
      'ht-hotel-header',
      'ht-hotel-info',
      'ht-room-list',
      'ht-rooms-section',
      'ht-tabs',
      'ht-pager',
      'ht-data-table',
      'ht-search-panel',
      'ht-filter-bar',
      'ht-empty-state',
      'ht-error-state',
      'ht-preloader',
      'ht-skeleton-card',
      'ht-page-head',
      'ht-desk-filter',
      'ht-booking-grid',
      'ht-dialog',
      'ht-confirm-dialog',
      'ht-toast',
      'ht-photo-viewer',
      'ht-photo-gallery',
      'ht-photos-queue',
      'ht-link',
      'ht-alert',
      'ht-auth-form',
      'ht-auth-page',
      'ht-code-resend',
      'ht-code-step',
      'ht-name-fields',
      'ht-new-password',
      'ht-avatar',
      'ht-account-row',
      'ht-profile-card',
      'ht-admin-list',
      'ht-admin-row',
      'ht-form-section',
      'ht-form-actions',
    ]);
  });
});
