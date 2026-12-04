import { Component } from '@angular/core';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { MultiselectField } from '@shared/ui/multiselect-field/multiselect-field';
import { SelectField } from '@shared/ui/select-field/select-field';
import { CHOICE_SAMPLES } from '../../models/choice-samples.constants';
import { FIELD_STATES } from '../../models/design-system.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the choice fields: `ht-select-field` (and its search over a long list with headings
 * and icons), `ht-multiselect-field` and `ht-date-range-field`, each closed in its empty, filled,
 * error and disabled state, and open as the design's templates draw it (the lists and the calendar).
 */
@Component({
  selector: 'ht-choices-gallery',
  imports: [DateRangeField, GalleryCell, GallerySection, MultiselectField, SelectField],
  templateUrl: './choices-gallery.html',
  host: { class: 'contents' },
})
export class ChoicesGallery {
  protected readonly states = FIELD_STATES;
  protected readonly samples = CHOICE_SAMPLES;
}
