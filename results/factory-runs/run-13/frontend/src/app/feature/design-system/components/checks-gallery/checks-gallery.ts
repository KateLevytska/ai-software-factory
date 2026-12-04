import { Component } from '@angular/core';
import { Checkbox } from '@shared/ui/checkbox/checkbox';
import { PasswordRequirements } from '@shared/ui/password-requirements/password-requirements';
import { PasswordStrength } from '@shared/ui/password-strength/password-strength';
import {
  CHECKBOX_SAMPLE_LABEL,
  CHECKBOX_STATES,
  PASSWORD_SAMPLES,
} from '../../models/input-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the boxes and the lines about a password: `ht-checkbox` unchecked, checked, in focus
 * and disabled, `ht-password-requirements` with none, some and all of them met, and
 * `ht-password-strength` weak, medium and strong.
 */
@Component({
  selector: 'ht-checks-gallery',
  imports: [Checkbox, GalleryCell, GallerySection, PasswordRequirements, PasswordStrength],
  templateUrl: './checks-gallery.html',
  host: { class: 'contents' },
})
export class ChecksGallery {
  protected readonly checkboxStates = CHECKBOX_STATES;
  protected readonly checkboxLabel = CHECKBOX_SAMPLE_LABEL;
  protected readonly passwords = PASSWORD_SAMPLES;
}
