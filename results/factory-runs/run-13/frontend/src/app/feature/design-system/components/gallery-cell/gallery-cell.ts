import { Component, input } from '@angular/core';

/** One variant or state of a component in the gallery: its name over the component drawn in it. */
@Component({
  selector: 'ht-gallery-cell',
  templateUrl: './gallery-cell.html',
  host: { class: 'flex min-w-0 flex-col gap-2' },
})
export class GalleryCell {
  /** The variant or state shown (`primary`, `error`). */
  readonly name = input.required<string>();
}
