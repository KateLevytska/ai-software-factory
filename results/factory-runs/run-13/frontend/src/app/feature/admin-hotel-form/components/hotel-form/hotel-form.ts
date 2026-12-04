import { Component, LOCALE_ID, computed, inject, input, model, output } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { IDLE_SAVE_STATUS, type FormSaveStatus } from '@shared/models/form-save-status.model';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import type { SelectOption } from '@shared/models/select-option.model';
import { Button } from '@shared/ui/button/button';
import { FormFooter } from '@shared/ui/form-footer/form-footer';
import { FormSection } from '@shared/ui/form-section/form-section';
import { MultiselectField } from '@shared/ui/multiselect-field/multiselect-field';
import { SelectField } from '@shared/ui/select-field/select-field';
import { TextArea } from '@shared/ui/text-area/text-area';
import { TextField } from '@shared/ui/text-field/text-field';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { HOTEL_FORM_TEXT } from '../../models/hotel-form.constants';
import type { HotelFormModel, HotelFormRefusals } from '../../models/hotel-form.model';
import { buildHotelFormOptions } from '../../utils/build-hotel-form-options.util';
import { validateHotelForm } from '../../validators/validate-hotel-form.validator';

/**
 * The hotel's form (`admin-hotel-form`, UC-19, BKG-RES-003): the name and place, the time zone, the
 * check-in time and the Google Maps link, the amenities and receptionists chosen from lists
 * (DEF-FORM-01), and the photos — with the one «Зберегти» at its very end (DEF-FORM-03; the page puts its photos' queue in the slot `photos`), enabled only
 * while every field is valid and no photo is still on its way, busy while the request runs
 * (DEF-FLD-10). It holds its values in `value` (the page reads them for its unsaved changes), shows
 * what the server refused at its field and emits the valid values; the request is the page's.
 */
@Component({
  selector: 'ht-hotel-form',
  imports: [
    Button,
    FormField,
    FormFooter,
    FormSection,
    MultiselectField,
    SelectField,
    TextArea,
    TextField,
  ],
  templateUrl: './hotel-form.html',
  host: { class: 'contents' },
})
export class HotelForm {
  readonly value = model.required<HotelFormModel>();
  /** The active receptionists to choose from. */
  readonly receptionists = input<readonly SelectOption[]>([]);
  /** The receptionists could not be read: the list is empty for that reason, so the save waits and the field offers a retry. */
  readonly receptionistsFailed = input(false);
  /** The fields the server refused, with the value that was sent and the words for each. */
  readonly refusals = input<HotelFormRefusals>({});
  /** A photo is still on its way: the save waits for it. */
  readonly photosBusy = input(false);
  /** The save: the request runs (busy, sends nothing twice) or failed in a way no field explains. */
  readonly saveStatus = input<FormSaveStatus>(IDLE_SAVE_STATUS);
  /** Where «Назад» leads: the router commands of the hotels list. */
  readonly backLink = input.required<readonly string[]>();
  readonly submitted = output<HotelFormModel>();
  readonly receptionistsRetry = output();

  protected readonly text = HOTEL_FORM_TEXT;
  protected readonly secondary = ButtonVariant.Secondary;
  private readonly locale = inject(LOCALE_ID);
  protected readonly options = computed(() => buildHotelFormOptions(this.locale, this.value()));
  protected readonly hotelForm = form(this.value, path => validateHotelForm(path, this.refusals));

  /** `submit` marks every field touched, so an invalid form shows its errors; only valid values go out. */
  protected async onSubmit(): Promise<void> {
    await submitValidForm(this.hotelForm, () => this.submitted.emit(this.value()));
  }
}
