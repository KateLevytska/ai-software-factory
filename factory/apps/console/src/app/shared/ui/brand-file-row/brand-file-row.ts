import { Component, input, output } from '@angular/core';
import type { BrandVariantChoice } from '@contracts';
import type { BrandFileView } from '@shared/models/approval.model';
import { BRAND_TEXT } from '@shared/models/brand.constants';
import { ApproveTick } from '@shared/ui/approve-tick/approve-tick';
import { BrandVariants } from '@shared/ui/brand-variants/brand-variants';
import { ImagePreview } from '@shared/ui/image-preview/image-preview';

/**
 * One file of the brand card — the logo, the favicon or a photo: the picture, her own instead,
 * her tick, and a prompt for three variants where the designer can draw them (run-8 BUG-38).
 */
@Component({
  selector: 'fc-brand-file-row',
  imports: [ApproveTick, BrandVariants, ImagePreview],
  templateUrl: './brand-file-row.html',
  host: {
    class: 'flex flex-col gap-2 rounded-md border border-border p-2',
    '[attr.data-file]': 'row().kind',
  },
})
export class BrandFileRow {
  readonly row = input.required<BrandFileView>();
  readonly tooLarge = input(false);
  /** What the person is told when her file is too large: the limit of the photo rules. */
  readonly hint = input('');
  /** Turns a repository path into the address of its picture. */
  readonly fileUrl = input<(path: string) => string>(path => path);
  readonly chosen = output<File>();
  readonly removed = output<void>();
  readonly ticked = output<boolean>();
  readonly asked = output<string>();
  readonly variantChosen = output<BrandVariantChoice>();

  protected readonly text = BRAND_TEXT;

  /** Takes the chosen file and empties the picker, so the same file can be chosen again. */
  protected choose(event: Event): void {
    const picker = event.target as HTMLInputElement;
    const file = picker.files?.[0];
    picker.value = '';
    if (file) this.chosen.emit(file);
  }
}
