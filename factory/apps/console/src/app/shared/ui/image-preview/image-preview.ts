import { Component, computed, input } from '@angular/core';

/**
 * A picture whose address changes while it is shown (a logo the person just chose is
 * a blob: URL, which NgOptimizedImage does not take): drawn as a contained background.
 */
@Component({
  selector: 'fc-image-preview',
  template: '',
  host: {
    role: 'img',
    class: 'block bg-preview-image bg-contain bg-no-repeat',
    '[attr.aria-label]': 'label()',
    '[attr.data-src]': 'url()',
    '[style.--preview-image]': 'css()',
  },
})
export class ImagePreview {
  readonly url = input.required<string>();
  readonly label = input.required<string>();

  protected readonly css = computed(() => `url("${this.url().replace(/"/g, '%22')}")`);
}
