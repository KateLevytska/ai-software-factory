import { describe, it, expect } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { formatDate, formatNumber } from '@angular/common';
import { HttpBackend, HttpXhrBackend } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { appConfig } from './app.config';

describe('appConfig', () => {
  it('F-01 AC-4: the app runs in identity.locale and formats dates and numbers by it', () => {
    TestBed.configureTestingModule({ providers: appConfig.providers });
    const locale = TestBed.inject(LOCALE_ID);
    expect(locale).toBe(PRODUCT_CONFIG.identity.locale);
    // Ukrainian: "2 грудня 2026" (genitive month), the comma as the decimal mark.
    expect(formatDate(new Date(2026, 11, 2), 'longDate', locale)).toMatch(/^2 грудня 2026\s*р\.$/);
    expect(formatNumber(1.5, locale)).toBe('1,5');
  });

  it('F-34 AC-2: the HTTP client runs on XHR, the only backend that reports upload progress, so a photo is sent at all', () => {
    TestBed.configureTestingModule({ providers: appConfig.providers });
    // The fetch backend throws on a request with `reportUploadProgress`: no photo would leave the browser.
    expect(TestBed.inject(HttpBackend)).toBeInstanceOf(HttpXhrBackend);
  });
});
