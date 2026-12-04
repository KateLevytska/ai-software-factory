import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Crumb } from '../../models/crumb.model';
import { DetailHeaderTexts } from '../../models/detail-header-texts.model';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The header of an item's page on a photo (pattern resource-details): breadcrumbs, the name (the
 * page's h1) with its stars, the place, and an action on the right (projected `headerAction`).
 * Light text: it lies on the backdrop's overlay.
 */
@Component({
  selector: '__prefix__-detail-header',
  imports: [Icon, RouterLink],
  templateUrl: './detail-header.html',
})
export class DetailHeader {
  readonly crumbs = input.required<readonly Crumb[]>();
  readonly heading = input.required<string>();
  /** Stars as a number (1–5); none for an item without them. */
  readonly stars = input<number | null>(null);
  /** The stars in words for screen readers: "4 зірки". */
  readonly starsLabel = input('');
  readonly place = input('');
  readonly texts = input.required<DetailHeaderTexts>();

  protected readonly starList = computed(() => Array.from({ length: this.stars() ?? 0 }));
}
