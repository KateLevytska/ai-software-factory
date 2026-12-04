import { Component, input } from '@angular/core';
import { PROFILE_CARD_ROOT } from './profile-card.constants';

/**
 * The card of the profile page (`ht-profile-card`, pattern account-profile): on the left the photo
 * (slot `photo`), its action (slot `photo-action`), what the photo may be (`photoHint`) and the
 * reason a photo was refused (`photoError`); on the right the name with the role in brackets
 * (`name`, `role`) over the content.
 */
@Component({
  selector: 'ht-profile-card',
  templateUrl: './profile-card.html',
  host: { class: 'contents' },
})
export class ProfileCard {
  /** The full name, the card's heading. */
  readonly name = input.required<string>();
  /** The role in words, in brackets after the name. */
  readonly role = input.required<string>();
  /** What the photo may be: its types and its limit. */
  readonly photoHint = input.required<string>();
  /** Why a photo was refused, shown at the photo; none while nothing was. */
  readonly photoError = input<string | null>(null);

  protected readonly rootClass = PROFILE_CARD_ROOT;
}
