import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_PREVIEW_TEXT } from '../../models/product-preview.constants';
import { BrandAssets } from './brand-assets';

describe('BrandAssets', () => {
  let fixture: ComponentFixture<BrandAssets>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BrandAssets] }).compileComponents();
    fixture = TestBed.createComponent(BrandAssets);
  });

  it('shows the provided assets as pictures', async () => {
    fixture.componentRef.setInput('assets', [
      { name: 'logo.svg', src: '/api/project/assets/logo.svg' },
    ]);
    await fixture.whenStable();
    const image: HTMLImageElement = (fixture.nativeElement as HTMLElement).querySelector('img')!;
    expect(image.getAttribute('src')).toBe('/api/project/assets/logo.svg');
    expect(image.getAttribute('alt')).toBe('logo.svg');
  });

  it('says what happens without assets and when a file was refused', async () => {
    fixture.componentRef.setInput('assets', []);
    fixture.componentRef.setInput('failed', true);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(PRODUCT_PREVIEW_TEXT.brand.empty);
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      PRODUCT_PREVIEW_TEXT.brand.failed
    );
  });
});
