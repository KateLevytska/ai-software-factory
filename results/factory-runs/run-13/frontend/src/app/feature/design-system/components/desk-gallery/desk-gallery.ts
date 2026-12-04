import { Component } from '@angular/core';
import { ButtonType } from '@shared/models/button-type.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { BookingGrid } from '@shared/ui/booking-grid/booking-grid';
import { Button } from '@shared/ui/button/button';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { DeskFilter } from '@shared/ui/desk-filter/desk-filter';
import { Icon } from '@shared/ui/icon/icon';
import { MultiselectField } from '@shared/ui/multiselect-field/multiselect-field';
import { PageHead } from '@shared/ui/page-head/page-head';
import { SelectField } from '@shared/ui/select-field/select-field';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { TextField } from '@shared/ui/text-field/text-field';
import { DESK_SAMPLES } from '../../models/desk-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the front desk's components: `ht-page-head` with its title and lead,
 * `ht-desk-filter` for one who serves one hotel and for one who serves several, and
 * `ht-booking-grid` holding cards (the placeholders of the desk's cards stand for them here).
 */
@Component({
  selector: 'ht-desk-gallery',
  imports: [
    BookingGrid,
    Button,
    DateRangeField,
    DeskFilter,
    GalleryCell,
    GallerySection,
    Icon,
    MultiselectField,
    PageHead,
    SelectField,
    SkeletonCard,
    TextField,
  ],
  templateUrl: './desk-gallery.html',
  host: { class: 'contents' },
})
export class DeskGallery {
  protected readonly samples = DESK_SAMPLES;
  protected readonly filters = [
    { name: 'one-hotel', withHotel: false },
    { name: 'several-hotels', withHotel: true },
  ];
  protected readonly submit = ButtonType.Submit;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly deskSkeleton = SkeletonCardVariant.Desk;
}
