import { Component } from '@angular/core';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';
import {
  BADGE_SAMPLE_LABEL,
  BUTTON_FORCED_LOOK,
  BUTTON_SAMPLE_ICON,
  BUTTON_SAMPLE_LABEL,
  BUTTON_STATES,
  DESIGN_SYSTEM_TEXT,
  ICON_SAMPLES,
} from '../../models/design-system.constants';

/** The gallery of the atoms: `ht-icon`, `ht-button` in every variant and state, and `ht-badge` in every variant. */
@Component({
  selector: 'ht-atoms-gallery',
  imports: [Badge, Button, GalleryCell, GallerySection, Icon],
  templateUrl: './atoms-gallery.html',
  host: { class: 'contents' },
})
export class AtomsGallery {
  protected readonly text = DESIGN_SYSTEM_TEXT;
  protected readonly iconNames = ICON_SAMPLES;
  protected readonly buttonVariants = Object.values(ButtonVariant);
  protected readonly buttonStates = BUTTON_STATES;
  protected readonly buttonLabel = BUTTON_SAMPLE_LABEL;
  protected readonly buttonIcon = BUTTON_SAMPLE_ICON;
  protected readonly buttonLook = BUTTON_FORCED_LOOK;
  protected readonly iconVariant = ButtonVariant.Icon;
  protected readonly badgeVariants = Object.values(BadgeVariant);
  protected readonly badgeLabel = BADGE_SAMPLE_LABEL;
}
