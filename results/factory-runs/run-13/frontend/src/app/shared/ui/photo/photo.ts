import { Component, input } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { environment } from '@env/environment';
import { Photo as PhotoRenditions } from '@shared/api/generated/api-models';
import { PhotoImageState } from './photo-image-state';
import { PHOTO_CONFIG } from './photo.config';

/**
 * The one shared photo place (`ht-photo`, DEF-IMG-01, DEF-UI-11): 4:3, the image cover-fitted, from
 * the photo's three renditions on the API (`srcset` of `photos.srcsetWidths`), its size set, lazy —
 * the main photo of a screen is `priority`. Without a photo, or when the file does not load, it shows
 * the brand's default picture and keeps its size and alt text. The template's slot (an `<img>`) is
 * these inputs, so every card and gallery gets the same image.
 */
@Component({
  selector: 'ht-photo',
  imports: [NgOptimizedImage],
  templateUrl: './photo.html',
  host: { class: 'contents' },
})
export class PhotoPlace {
  /** The photo as the API gives it; none shows the default picture. */
  readonly photo = input<PhotoRenditions | null>(null);
  /** What the picture shows, for a person who cannot see it; empty when it only decorates. */
  readonly alt = input('');
  /** The main photo of a screen: loaded at once instead of lazily. */
  readonly priority = input(false);
  /** The width the place takes at each width of the screen, as the image's `sizes`. */
  readonly sizes = input<string>(PHOTO_CONFIG.sizes);
  /** Where the photo's paths lie: the API unless told otherwise (a sample of the gallery lies on this site). */
  readonly origin = input<string>(environment.apiBaseUrl);
  /** The classes a screen gives the place (`sm:w-60 sm:shrink-0`): the host has no box, so they go to the figure. */
  readonly class = input('');

  protected readonly size = PHOTO_CONFIG;
  /** The photo's image and the default picture that takes its place (DEF-UI-11, FE-PERF-05). */
  protected readonly state = new PhotoImageState(this.photo, this.origin, this.sizes);
}
