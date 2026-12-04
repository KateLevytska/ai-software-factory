import { NgTemplateOutlet } from '@angular/common';
import { Component } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { AdminList } from '@shared/ui/admin-list/admin-list';
import { AdminRow } from '@shared/ui/admin-row/admin-row';
import { Button } from '@shared/ui/button/button';
import { FormActions } from '@shared/ui/form-actions/form-actions';
import { FormSection } from '@shared/ui/form-section/form-section';
import { TextField } from '@shared/ui/text-field/text-field';
import { PhotoPlace } from '@shared/ui/photo/photo';
import { listRange } from '@shared/utils/list-range.util';
import { ADMIN_SAMPLE_TEXT } from '../../models/admin-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the admin's list pieces: `ht-admin-row`
 * with a photo, a name, a place, two facts and the three actions, and `ht-admin-list` holding rows, and the form's `ht-form-section` and `ht-form-actions`.
 */
@Component({
  selector: 'ht-admin-gallery',
  imports: [
    AdminList,
    AdminRow,
    Button,
    FormActions,
    FormSection,
    GalleryCell,
    GallerySection,
    NgTemplateOutlet,
    PhotoPlace,
    TextField,
  ],
  templateUrl: './admin-gallery.html',
  host: { class: 'contents' },
})
export class AdminGallery {
  protected readonly text = ADMIN_SAMPLE_TEXT;
  protected readonly rows = listRange(1, ADMIN_SAMPLE_TEXT.rowCount);
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly danger = ButtonVariant.Danger;
}
