import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { LoadStatus } from '@shared/models/load-status.enum';
import { ShowcaseTexts } from '@shared/models/showcase-texts.model';
import { SHOWCASE_SECTION_CONFIG } from './showcase-section.config';
import { Icon } from '@shared/ui/icon/icon';

let nextId = 0;

/**
 * A section of photo cards (pattern home-showcase): a heading with an accent word, a link to the full
 * list, and the projected cards in a mosaic; placeholders while loading, a message when empty, and a
 * message with a retry when the list could not be read.
 */
@Component({
  selector: '__prefix__-showcase-section',
  imports: [Icon, RouterLink, Button],
  templateUrl: './showcase-section.html',
})
export class ShowcaseSection {
  readonly heading = input.required<string>();
  /** The highlighted end of the heading ("Popular" + "places"). */
  readonly accent = input<string>();
  readonly allLabel = input.required<string>();
  readonly allLink = input.required<string | readonly string[]>();
  readonly status = input.required<LoadStatus>();
  readonly texts = input.required<ShowcaseTexts>();
  /** The person asks to read the list again after it failed. */
  readonly retry = output<void>();

  protected readonly loadStatus = LoadStatus;
  protected readonly placeholders = SHOWCASE_SECTION_CONFIG.placeholderSpans;
  protected readonly headingId = `__prefix__-showcase-${nextId++}`;
}
