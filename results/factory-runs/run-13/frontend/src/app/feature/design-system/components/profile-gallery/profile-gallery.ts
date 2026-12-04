import { Component } from '@angular/core';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { AccountRow } from '@shared/ui/account-row/account-row';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { ProfileCard } from '@shared/ui/profile-card/profile-card';
import { PHOTO_SAMPLE } from '../../models/frame-samples.constants';
import { PROFILE_SAMPLES } from '../../models/profile-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the profile page's components: `ht-avatar` (initials, a photo),
 * `ht-account-row` (a confirmed e-mail with its action, one not confirmed) and `ht-profile-card`
 * (with the person's photo, with the initials and the reason a photo was refused).
 */
@Component({
  selector: 'ht-profile-gallery',
  imports: [AccountRow, Avatar, Badge, Button, GalleryCell, GallerySection, ProfileCard],
  templateUrl: './profile-gallery.html',
  host: { class: 'contents' },
})
export class ProfileGallery {
  protected readonly samples = PROFILE_SAMPLES;
  protected readonly photo = PHOTO_SAMPLE;
  protected readonly success = BadgeVariant.Success;
  protected readonly secondary = ButtonVariant.Secondary;
}
