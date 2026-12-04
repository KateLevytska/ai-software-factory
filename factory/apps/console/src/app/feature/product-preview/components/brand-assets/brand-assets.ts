import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';
import { PRODUCT_PREVIEW_TEXT } from '../../models/product-preview.constants';
import type { BrandAssetViewModel } from '../../models/product-preview.model';

/** Brand assets the product owner provides (logo, favicon, photos) and the control to add more. */
@Component({
  selector: 'fc-brand-assets',
  imports: [NgOptimizedImage],
  templateUrl: './brand-assets.html',
})
export class BrandAssets {
  readonly assets = input.required<readonly BrandAssetViewModel[]>();
  readonly failed = input(false);
  readonly added = output<readonly File[]>();

  protected readonly text = PRODUCT_PREVIEW_TEXT.brand;
  /** Assets whose file failed to load: shown by name only, without an empty frame (FE-PERF-05). */
  private readonly brokenSources = signal<ReadonlySet<string>>(new Set());
  protected readonly items = computed(() => {
    const broken = this.brokenSources();
    return this.assets().map(asset => ({
      ...asset,
      shown: broken.has(asset.src) ? null : asset.src,
    }));
  });

  /** A file that does not load leaves no empty frame (FE-PERF-05). */
  protected hideImage(src: string): void {
    this.brokenSources.update(broken => new Set([...broken, src]));
  }

  /** Hands the chosen files on and empties the picker, so the same file can be chosen again. */
  protected add(event: Event): void {
    const picker = event.target as HTMLInputElement;
    const files = Array.from(picker.files ?? []);
    picker.value = '';
    if (files.length) this.added.emit(files);
  }
}
