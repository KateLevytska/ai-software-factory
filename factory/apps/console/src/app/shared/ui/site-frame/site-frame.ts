import { Component, input } from '@angular/core';
import type { SafeResourceUrl } from '@angular/platform-browser';

/**
 * A page of the running product in an iframe (the Product preview, a mockup): the page when its
 * address is known, otherwise what the parent puts inside (why there is no page yet).
 */
@Component({
  selector: 'fc-site-frame',
  templateUrl: './site-frame.html',
})
export class SiteFrame {
  /** Made safe by the parent from the Factory's own API, never from a person. */
  readonly url = input<SafeResourceUrl | null>(null);
  readonly title = input.required<string>();
  readonly frameClass = input('');
  readonly width = input<number | null>(null);
  readonly height = input<number | null>(null);
}
