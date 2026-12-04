import { Component } from '@angular/core';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { PasswordField } from '@shared/ui/password-field/password-field';
import { TextArea } from '@shared/ui/text-area/text-area';
import { TextField } from '@shared/ui/text-field/text-field';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';
import { FIELD_SAMPLES, FIELD_STATES } from '../../models/design-system.constants';

/** The gallery of the fields: `ht-text-field`, `ht-password-field` and `ht-text-area` in each state. */
@Component({
  selector: 'ht-fields-gallery',
  imports: [GalleryCell, GallerySection, PasswordField, TextArea, TextField],
  templateUrl: './fields-gallery.html',
  host: { class: 'contents' },
})
export class FieldsGallery {
  protected readonly states = FIELD_STATES;
  protected readonly samples = FIELD_SAMPLES;
  protected readonly fieldType = TextFieldType;
}
