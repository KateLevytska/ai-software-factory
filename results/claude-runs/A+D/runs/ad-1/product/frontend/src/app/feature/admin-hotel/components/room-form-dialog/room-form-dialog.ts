import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormField, form, max, maxLength, min, required, submit } from '@angular/forms/signals';
import { Dialog } from 'primeng/dialog';
import { InputNumber } from 'primeng/inputnumber';
import { MultiSelect } from 'primeng/multiselect';
import { Textarea } from 'primeng/textarea';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { AdminRoom, RoomFeature, RoomInput } from '@shared/api/generated/api-models';
import { ROOM_FEATURE_LOOK } from '@shared/models/hotel-facts.constants';
import { DialogFooter } from '@shared/ui/dialog-footer/dialog-footer';
import { FieldFrame } from '@shared/ui/field-frame/field-frame';
import { PhotoListEditor } from '@shared/ui/photo-list-editor/photo-list-editor';
import { TextField } from '@shared/ui/text-field/text-field';
import { HOTEL_FORM_TEXT, ROOM_FORM_TEXT } from '../../models/admin-hotel.constants';
import { ADMIN_HOTEL_CONFIG } from '../../admin-hotel.config';
import { PhotoDraftsService } from '../../services/photo-drafts-service/photo-drafts-service';
import { applyRequiredText } from '../../utils/apply-required-text.util';
import { buildRoomFormValue } from '../../utils/build-room-form-value.util';
import { toRoomInput } from '../../utils/to-room-input.util';

const { shortTextMaxLength } = PRODUCT_CONFIG.fields;
const { guestsMin, guestsMax } = PRODUCT_CONFIG.domain.stay;
const { unitDescriptionMaxLength } = PRODUCT_CONFIG.domain.resources;

/**
 * A room's form in a dialog (BKG-RES-001, BKG-RES-003): name, category, rooms, guests, area, the
 * features chosen from the product's list, the description, the price per night and the photos,
 * saved together by one Save. A new room's form is empty; a changed one's opens with its values.
 */
@Component({
  selector: 'ht-room-form-dialog',
  imports: [
    FormField,
    Dialog,
    InputNumber,
    MultiSelect,
    Textarea,
    DialogFooter,
    FieldFrame,
    PhotoListEditor,
    TextField,
  ],
  providers: [PhotoDraftsService],
  templateUrl: './room-form-dialog.html',
})
export class RoomFormDialog {
  protected readonly photos = inject(PhotoDraftsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly visible = model(false);
  /** The room to change; none for a new one. */
  readonly room = input<AdminRoom | null>(null);
  readonly busy = input(false);
  readonly message = input<string | null>(null);
  readonly saved = output<RoomInput>();

  protected readonly text = ROOM_FORM_TEXT;
  protected readonly labels = FieldLabels.Visible;
  protected readonly currency = PRODUCT_CONFIG.identity.currency;
  protected readonly locale = PRODUCT_CONFIG.identity.locale;
  protected readonly heading = computed(() =>
    this.room() ? ROOM_FORM_TEXT.editTitle : ROOM_FORM_TEXT.addTitle
  );
  protected readonly featureChoices = Object.values(RoomFeature).map(feature => ({
    label: ROOM_FEATURE_LOOK[feature].label,
    value: feature,
  }));
  protected readonly model = linkedSignal(() => buildRoomFormValue(this.room()));
  protected readonly roomForm = form(this.model, fields => {
    applyRequiredText(fields.name, shortTextMaxLength);
    applyRequiredText(fields.category, shortTextMaxLength);
    min(fields.rooms, 1);
    max(fields.rooms, ADMIN_HOTEL_CONFIG.roomsMax);
    min(fields.capacity, guestsMin);
    max(fields.capacity, guestsMax);
    min(fields.size, 1);
    max(fields.size, ADMIN_HOTEL_CONFIG.sizeMax);
    maxLength(fields.description, unitDescriptionMaxLength, {
      message: HOTEL_FORM_TEXT.tooLong(unitDescriptionMaxLength),
    });
    required(fields.price, { message: HOTEL_FORM_TEXT.required });
    min(fields.price, 0);
  });
  protected readonly ready = computed(() => this.roomForm().valid() && !this.photos.busy());

  constructor() {
    effect(() => this.photos.reset(this.room()?.photos ?? []));
  }

  /** The chosen files are sent at once; each one's progress and error show in the form. */
  protected addPhotos(files: File[]): void {
    this.photos.add(files).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  protected async save(): Promise<void> {
    await submit(this.roomForm, async () => {
      this.saved.emit(toRoomInput(this.model(), this.photos.keys()));
      return undefined;
    });
  }
}
