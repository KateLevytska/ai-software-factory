import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, input, linkedSignal, output } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { Select } from 'primeng/select';
import {
  FontCategory,
  FontRole,
  findFontOption,
  type BrandFontChoice,
  type BrandFontOption,
  type BrandFonts,
} from '@contracts';
import {
  BRAND_FONTS_TEXT,
  FONT_FIELD_ID,
  FONT_LABEL_SUFFIX,
  NO_BRAND_FONTS,
  NO_FONT_CHOICE,
} from '@shared/models/brand-fonts.constants';
import { loadStylesheet } from '@shared/utils/load-stylesheet.util';
import { toFontStacks } from '@shared/utils/to-font-stacks.util';
import { FontSample } from '@shared/ui/font-sample/font-sample';

/** One kind of fonts in a select: its name and its families. */
interface FontGroup {
  readonly label: string;
  readonly items: readonly BrandFontOption[];
}

/** The fonts of the list by kind, in the list's order; a kind without fonts is left out. */
function groupOptions(options: readonly BrandFontOption[]): FontGroup[] {
  const buildGroup = (category: FontCategory): FontGroup => ({
    label: BRAND_FONTS_TEXT.categories[category],
    items: options.filter(option => option.category === category),
  });
  return Object.values(FontCategory)
    .map(buildGroup)
    .filter(group => group.items.length);
}

/** A family of the list as the select holds it; empty when the list has no such family. */
const toListFamily = (value: string, options: readonly BrandFontOption[]): string =>
  findFontOption(options, value)?.family ?? '';

/**
 * The brand's fonts on the brand card (DEF-DS-08): a select per role with every font of the
 * Factory's list, grouped by kind and each name drawn in its own font, and a sample in the
 * product's language. The fonts load from the font CDN's one stylesheet the orchestrator gives;
 * her choice becomes the product's `brand.fonts` at approval.
 */
@Component({
  selector: 'fc-brand-fonts',
  imports: [FontSample, FormField, Select],
  templateUrl: './brand-fonts.html',
})
export class BrandFontsPicker {
  /** The fonts as the card shows them now: the designer's, or the ones she chose. */
  readonly fonts = input<BrandFonts>(NO_BRAND_FONTS);
  /** The Factory's list of fonts and the one stylesheet that loads them. */
  readonly choice = input<BrandFontChoice>(NO_FONT_CHOICE);
  readonly changed = output<BrandFonts>();

  protected readonly text = BRAND_FONTS_TEXT;
  /** The families the selects hold; a font outside the list shows the placeholder. */
  private readonly chosen = linkedSignal<BrandFonts>(() => ({
    heading: toListFamily(this.fonts().heading, this.choice().options),
    body: toListFamily(this.fonts().body, this.choice().options),
  }));
  protected readonly fontsForm = form(this.chosen);
  protected readonly fields = Object.values(FontRole).map(role => ({
    role,
    id: `${FONT_FIELD_ID}${role}`,
    labelId: `${FONT_FIELD_ID}${role}${FONT_LABEL_SUFFIX}`,
    label: this.text.roles[role],
    field: this.fontsForm[role],
  }));
  protected readonly groups = computed(() => groupOptions(this.choice().options));
  protected readonly stacks = computed(() => toFontStacks(this.fonts(), this.choice().options));

  constructor() {
    const page = inject(DOCUMENT);
    effect(() => {
      const { stylesheet } = this.choice();
      if (stylesheet) loadStylesheet(page, stylesheet);
    });
  }

  /** Her font for one role; the other stays as the card shows it. */
  protected choose(role: FontRole, family: string): void {
    this.changed.emit({ ...this.fonts(), [role]: family });
  }
}
