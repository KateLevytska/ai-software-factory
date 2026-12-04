import { Component, computed, input } from '@angular/core';
import { splitHeading } from '@shared/utils/split-heading.util';
import { CoverPhoto } from '../cover-photo/cover-photo';
import { EntranceDelay } from '../entrance-delay/entrance-delay';
import { HERO_BANNER_CONFIG } from './hero-banner.config';

/**
 * The banner of the home page (pattern home-showcase, FE-UI-01): the brand photo under an overlay,
 * a heading whose letters rise one after another, then the lead and the page's projected actions.
 * Screen readers get the heading as one text; with reduced motion everything is shown at once.
 */
@Component({
  selector: '__prefix__-hero-banner',
  imports: [CoverPhoto, EntranceDelay],
  templateUrl: './hero-banner.html',
})
export class HeroBanner {
  readonly heading = input.required<string>();
  readonly lead = input.required<string>();

  protected readonly config = HERO_BANNER_CONFIG;
  protected readonly words = computed(() =>
    splitHeading(this.heading(), {
      startMs: HERO_BANNER_CONFIG.headingStartMs,
      stepMs: HERO_BANNER_CONFIG.letterStepMs,
    })
  );
}
