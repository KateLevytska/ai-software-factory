import { Component, input } from '@angular/core';

let nextSectionId = 0;

/** One component of the gallery: a section headed by its tag, with what shows it as the content. */
@Component({
  selector: 'ht-gallery-section',
  templateUrl: './gallery-section.html',
  host: { class: 'contents' },
})
export class GallerySection {
  /** The component's tag, as the heading names it (`ht-button`). */
  readonly tag = input.required<string>();

  protected readonly headingId = `gallery-section-${nextSectionId++}`;
}
