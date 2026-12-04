import { Component, computed, input, output, signal } from '@angular/core';
import { TaskState } from '@contracts';
import type { ApprovalBrandVariants, BrandVariant, BrandVariantChoice } from '@contracts';
import { BRAND_TEXT } from '@shared/models/brand.constants';
import { BrandIcon } from '@shared/ui/brand-icon/brand-icon';
import { ImagePreview } from '@shared/ui/image-preview/image-preview';

const PICTURE_ITEMS: ReadonlySet<string> = new Set(['logo', 'favicon']);

/**
 * A variant with the address of its picture, when it is a file, and the new name of the product
 * when it is a logo whose wordmark reads one: taking it renames the product (run-12).
 */
const describeVariant = (variant: BrandVariant, url: (path: string) => string) => ({
  ...variant,
  url: variant.file ? url(variant.file) : null,
  renames: variant.name ? BRAND_TEXT.variants.renames(variant.name) : null,
});

/** A request as the card shows it: the prompt, whether it is still drawn or why it failed, its variants. */
function describeRequest(request: ApprovalBrandVariants, url: (path: string) => string) {
  const toView = (variant: BrandVariant) => describeVariant(variant, url);
  return {
    taskId: request.taskId,
    prompt: request.prompt,
    // A run that failed is not drawing any more (run-9: the card kept saying «drawing»).
    failure: request.failure ?? null,
    drawing: !request.failure && request.state !== TaskState.Done,
    variants: request.variants.map(toView),
  };
}

/**
 * The prompt of one item of the brand card (run-8 BUG-38): the person writes what she wants
 * instead, the designer draws three variants, and she takes one of them.
 */
@Component({
  selector: 'fc-brand-variants',
  imports: [BrandIcon, ImagePreview],
  templateUrl: './brand-variants.html',
})
export class BrandVariants {
  /** The item's key: logo, favicon, colour:primary, icon:search. */
  readonly item = input.required<string>();
  readonly label = input.required<string>();
  /** What was asked for this item so far, oldest first. */
  readonly drawn = input<readonly ApprovalBrandVariants[]>([]);
  /** Turns a repository path into the address of its picture. */
  readonly fileUrl = input<(path: string) => string>(path => path);
  readonly asked = output<string>();
  readonly chosen = output<BrandVariantChoice>();

  protected readonly text = BRAND_TEXT;
  protected readonly prompt = signal('');
  /** The logo and the favicon are pictures in their own colours; an icon takes the text colour. */
  protected readonly isPicture = computed(() => PICTURE_ITEMS.has(this.item()));
  protected readonly requests = computed(() =>
    this.drawn().map(request => describeRequest(request, this.fileUrl()))
  );

  protected write(value: string): void {
    this.prompt.set(value);
  }

  protected ask(): void {
    const prompt = this.prompt().trim();
    if (!prompt) return;
    this.asked.emit(prompt);
    this.prompt.set('');
  }

  protected choose(variantsTaskId: string, variantId: string): void {
    this.chosen.emit({ variantsTaskId, variantId });
  }
}
