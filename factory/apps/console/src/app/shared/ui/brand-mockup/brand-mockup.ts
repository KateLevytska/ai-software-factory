import { Component, computed, input } from '@angular/core';
import type { BrandFonts } from '@contracts';
import { BRAND_FALLBACK, BRAND_TEXT } from '@shared/models/brand.constants';
import { ImagePreview } from '@shared/ui/image-preview/image-preview';

/**
 * A small page of the product drawn with the brand on the card: header with the logo
 * and navigation, a search form, a room card with price and status, the footer. It
 * redraws as the person changes a colour or chooses a logo, before any agent runs.
 * The colours reach the template as the --mock-* values of its host (tokens
 * bg-mock-primary … in styles.css).
 */
@Component({
  selector: 'fc-brand-mockup',
  imports: [ImagePreview],
  templateUrl: './brand-mockup.html',
  host: {
    class: 'block',
    '[style.--mock-primary]': 'colours().primary',
    '[style.--mock-accent]': 'colours().accent',
    '[style.--mock-neutral]': 'colours().neutral',
    '[style.--mock-success]': 'colours().success',
    '[style.--mock-surface]': 'colours().surface',
    '[style.--mock-on-primary]': 'colours().onPrimary',
    '[style.--mock-heading]': 'headingFont()',
    '[style.--mock-body]': 'bodyFont()',
  },
})
export class BrandMockup {
  readonly name = input.required<string>();
  readonly palette = input.required<Readonly<Record<string, string>>>();
  /** The heading's and the text's CSS `font-family`: the stacks of the brand's fonts (DEF-DS-08). */
  readonly fonts = input.required<BrandFonts>();
  readonly logoUrl = input<string | null>(null);

  protected readonly text = BRAND_TEXT.mock;
  protected readonly colours = computed(() => {
    const item = this.palette();
    return {
      primary: item['primary'] ?? BRAND_FALLBACK.primary,
      accent: item['accent'] ?? BRAND_FALLBACK.accent,
      neutral: item['neutral'] ?? BRAND_FALLBACK.neutral,
      success: item['success'] ?? BRAND_FALLBACK.success,
      surface: item['background'] ?? item['surface'] ?? BRAND_FALLBACK.surface,
      onPrimary: item['onPrimary'] ?? BRAND_FALLBACK.onPrimary,
    };
  });
  protected readonly headingFont = computed(() => this.fonts().heading);
  protected readonly bodyFont = computed(() => this.fonts().body);
}
