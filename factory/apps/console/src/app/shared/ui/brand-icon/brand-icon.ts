import { Component, computed, input } from '@angular/core';
import { PIcon } from '@primeicons/angular/p-icon';

/**
 * An icon of the brand as the product will show it (run-8 BUG-38: the card showed only names):
 * a PrimeIcon by its name, or an own SVG of the brand drawn in the colour of the text around it.
 */
@Component({
  selector: 'fc-brand-icon',
  imports: [PIcon],
  templateUrl: './brand-icon.html',
  host: {
    class: 'inline-flex size-5 shrink-0',
    role: 'img',
    '[attr.aria-label]': 'label()',
    // An own SVG: the host itself, painted in the text colour through the SVG's shape.
    '[class.mask-icon]': 'mask() !== null',
    '[class.bg-current]': 'mask() !== null',
    '[style.--icon-mask]': 'mask()',
  },
})
export class BrandIcon {
  /** A PrimeIcons name (search, map-marker); null for an own icon. */
  readonly primeIcon = input<string | null>(null);
  /** The address of an own SVG; null for a PrimeIcon. */
  readonly url = input<string | null>(null);
  readonly label = input.required<string>();

  protected readonly mask = computed(() => {
    const url = this.url();
    return url ? `url("${url.replace(/"/g, '%22')}")` : null;
  });
}
