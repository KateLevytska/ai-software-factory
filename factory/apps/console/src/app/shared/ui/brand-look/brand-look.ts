import { Component, computed, input, output } from '@angular/core';
import { BrandCorners, BrandFieldLabels, type BrandLook } from '@contracts';
import { BRAND_LOOK_BLUR, BRAND_LOOK_TEXT } from '@shared/models/brand-look.constants';

/** One choice of a look option, with whether it is the current one. */
interface LookOption<T> {
  readonly value: T;
  readonly label: string;
  readonly chosen: boolean;
}

const listOptions = <T extends string>(labels: Readonly<Record<T, string>>, current: T) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]): LookOption<T> => ({
    value,
    label,
    chosen: value === current,
  }));

/**
 * The product's look on the brand card (DEF-UI-04, DEF-DS-02…04): the corners, the blur of the
 * background photos and whether the fields show their labels. She sees what the product has now
 * and changes it here; the choice becomes the product's `brand` variables at approval.
 */
@Component({
  selector: 'fc-brand-look',
  templateUrl: './brand-look.html',
})
export class BrandLookPicker {
  readonly look = input.required<BrandLook>();
  readonly changed = output<BrandLook>();

  protected readonly text = BRAND_LOOK_TEXT;
  protected readonly blur = BRAND_LOOK_BLUR;
  protected readonly corners = computed(() =>
    listOptions(BRAND_LOOK_TEXT.corners, this.look().corners)
  );
  protected readonly labels = computed(() =>
    listOptions(BRAND_LOOK_TEXT.fieldLabels, this.look().fieldLabels)
  );

  protected chooseCorners(corners: BrandCorners): void {
    this.changed.emit({ ...this.look(), corners });
  }

  protected chooseLabels(fieldLabels: BrandFieldLabels): void {
    this.changed.emit({ ...this.look(), fieldLabels });
  }

  protected chooseBlur(event: Event): void {
    const blur = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(blur)) this.changed.emit({ ...this.look(), backdropBlurPx: blur });
  }
}
