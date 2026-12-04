import { Component } from '@angular/core';
import { CodeField } from '@shared/ui/code-field/code-field';
import { NumberField } from '@shared/ui/number-field/number-field';
import { RatingField } from '@shared/ui/rating-field/rating-field';
import { StepperField } from '@shared/ui/stepper-field/stepper-field';
import { FIELD_STATES } from '../../models/design-system.constants';
import { INPUT_SAMPLES, STEPPER_STATES } from '../../models/input-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the fields with a number, a code or stars: `ht-stepper-field` at its limits,
 * `ht-number-field` and `ht-code-field` in each state of a field, and `ht-rating-field` with nothing
 * chosen, a low rating with the apology under it and a high one.
 */
@Component({
  selector: 'ht-inputs-gallery',
  imports: [CodeField, GalleryCell, GallerySection, NumberField, RatingField, StepperField],
  templateUrl: './inputs-gallery.html',
  host: { class: 'contents' },
})
export class InputsGallery {
  protected readonly states = FIELD_STATES;
  protected readonly stepperStates = STEPPER_STATES;
  protected readonly samples = INPUT_SAMPLES;
}
