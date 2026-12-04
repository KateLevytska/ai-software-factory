import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormField, form, maxLength, submit, validate } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { MultiSelect } from 'primeng/multiselect';
import { Select } from 'primeng/select';
import { Textarea } from 'primeng/textarea';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { Amenity } from '@shared/api/generated/api-models';
import { AMENITY_LOOK } from '@shared/models/hotel-facts.constants';
import { ChoiceOption } from '@shared/models/stay-change.model';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { FieldFrame } from '@shared/ui/field-frame/field-frame';
import { TextField } from '@shared/ui/text-field/text-field';
import { HotelFormValue } from '../../models/hotel-form-value.model';
import { HOTEL_FORM_TEXT } from '../../models/admin-hotel.constants';
import { applyRequiredText } from '../../utils/apply-required-text.util';

const { shortTextMaxLength, longTextMaxLength } = PRODUCT_CONFIG.fields;
/** A hotel has one to five stars (BKG-RES-001). */
const TOP_STARS = 5;
const STAR_CHOICES = Array.from({ length: TOP_STARS }, (_, index) => ({
  label: '★'.repeat(index + 1),
  value: index + 1,
}));

/**
 * A hotel's fields (BKG-RES-001, BKG-RES-003): the name, the place, the stars, the description, the
 * amenities, the time zone of the browser's list, the check-in time, the Google Maps link and the
 * receptionists — every closed list chosen (DEF-FORM-01). The photos' section is projected
 * (`formPhotos`) above the one Save at the end.
 */
@Component({
  selector: 'ht-hotel-form',
  imports: [
    FormField,
    ButtonDirective,
    InputText,
    MultiSelect,
    Select,
    Textarea,
    AlertMessage,
    FieldFrame,
    TextField,
  ],
  templateUrl: './hotel-form.html',
})
export class HotelForm {
  readonly initial = input.required<HotelFormValue>();
  readonly timeZones = input.required<readonly string[]>();
  readonly receptionists = input<readonly ChoiceOption[]>([]);
  readonly busy = input(false);
  /** A photo is still being sent: the save waits for it. */
  readonly photosBusy = input(false);
  readonly message = input<string | null>(null);
  readonly saved = output<HotelFormValue>();

  protected readonly text = HOTEL_FORM_TEXT;
  protected readonly labels = FieldLabels.Visible;
  protected readonly starChoices = STAR_CHOICES;
  protected readonly amenityChoices = Object.values(Amenity).map(amenity => ({
    label: AMENITY_LOOK[amenity].label,
    value: amenity,
  }));
  protected readonly zoneChoices = computed(() => [...this.timeZones()]);
  protected readonly receptionistChoices = computed(() => [...this.receptionists()]);
  protected readonly model = linkedSignal<HotelFormValue>(() => ({ ...this.initial() }));
  protected readonly hotelForm = form(this.model, fields => {
    applyRequiredText(fields.name, shortTextMaxLength);
    applyRequiredText(fields.city, shortTextMaxLength);
    applyRequiredText(fields.country, shortTextMaxLength);
    applyRequiredText(fields.timeZone, shortTextMaxLength);
    maxLength(fields.description, longTextMaxLength, {
      message: HOTEL_FORM_TEXT.tooLong(longTextMaxLength),
    });
    validate(fields.checkInTime, ({ value }) =>
      value() ? undefined : { kind: 'required', message: HOTEL_FORM_TEXT.required }
    );
  });
  protected readonly descriptionMessages = computed(() => {
    const field = this.hotelForm.description();
    return field.touched() ? field.errors().map(error => error.message ?? '') : [];
  });

  /** The form holds changes not saved yet. */
  isDirty(): boolean {
    return this.hotelForm().dirty();
  }

  /** The values were saved: nothing is left to ask about when leaving. */
  markSaved(): void {
    this.hotelForm().reset();
  }

  protected async save(): Promise<void> {
    await submit(this.hotelForm, async () => {
      this.saved.emit(this.model());
      return undefined;
    });
  }
}
