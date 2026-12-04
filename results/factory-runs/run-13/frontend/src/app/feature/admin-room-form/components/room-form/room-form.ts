import { Component, LOCALE_ID, computed, inject, input, model, output } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { IDLE_SAVE_STATUS, type FormSaveStatus } from '@shared/models/form-save-status.model';
import { GUEST_WORDS } from '@shared/models/guest-words.constants';
import { AREA_UNIT, ROOM_COUNT_WORDS } from '@shared/models/room-words.constants';
import { FormFooter } from '@shared/ui/form-footer/form-footer';
import { FormSection } from '@shared/ui/form-section/form-section';
import { MultiselectField } from '@shared/ui/multiselect-field/multiselect-field';
import { NumberField } from '@shared/ui/number-field/number-field';
import { SelectField } from '@shared/ui/select-field/select-field';
import { TextArea } from '@shared/ui/text-area/text-area';
import { TextField } from '@shared/ui/text-field/text-field';
import { findCurrencySymbol } from '@shared/utils/find-currency-symbol.util';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { ADMIN_ROOM_FORM_CONFIG } from '../../admin-room-form.config';
import { ROOM_FORM_TEXT } from '../../models/room-form.constants';
import type { RoomFormModel, RoomFormRefusals } from '../../models/room-form.model';
import { buildRoomFormOptions } from '../../utils/build-room-form-options.util';
import { validateRoomForm } from '../../validators/validate-room-form.validator';

/**
 * The room's form (`admin-room-form`, UC-20, BKG-RES-003): the name, category, rooms, guests, area and
 * price per night — each number with its unit —, the description with its counter, the features
 * chosen from their list (DEF-FORM-01), and the photos, with the one «Зберегти» at its very end
 * (DEF-FORM-03; the page puts its photos' queue in the slot `photos`), enabled only while every field is
 * valid and no photo is still on its way, busy while the request runs (DEF-FLD-10). It holds its values
 * in `value`, shows what the server refused at its field and emits the valid values; the request is
 * the page's.
 */
@Component({
  selector: 'ht-room-form',
  imports: [
    FormField,
    FormFooter,
    FormSection,
    MultiselectField,
    NumberField,
    SelectField,
    TextArea,
    TextField,
  ],
  templateUrl: './room-form.html',
  host: { class: 'contents' },
})
export class RoomForm {
  readonly value = model.required<RoomFormModel>();
  /** Where «Назад» leads: the router commands of the hotel's rooms. */
  readonly backLink = input.required<readonly string[]>();
  /** The fields the server refused, with the value that was sent and the words for each. */
  readonly refusals = input<RoomFormRefusals>({});
  /** A photo is still on its way: the save waits for it. */
  readonly photosBusy = input(false);
  /** The save: the request runs (busy, sends nothing twice) or failed in a way no field explains. */
  readonly saveStatus = input<FormSaveStatus>(IDLE_SAVE_STATUS);
  readonly submitted = output<RoomFormModel>();

  protected readonly text = ROOM_FORM_TEXT;
  protected readonly config = ADMIN_ROOM_FORM_CONFIG;
  protected readonly roomCountWords = ROOM_COUNT_WORDS;
  protected readonly guestWords = GUEST_WORDS;
  protected readonly areaUnit = AREA_UNIT;
  protected readonly options = buildRoomFormOptions();
  /** The unit of the price after its number, with the currency's sign from `Intl`: «₴ за ніч» (DEF-PRC-01, FE-TEXT-06). */
  protected readonly priceUnit = `${findCurrencySymbol(PRODUCT_CONFIG.identity.currency, inject(LOCALE_ID))} ${ROOM_FORM_TEXT.perNight}`;
  protected readonly roomForm = form(this.value, path => validateRoomForm(path, this.refusals));
  protected readonly invalid = computed(() => this.roomForm().invalid());

  /** `submit` marks every field touched, so an invalid form shows its errors; only valid values go out. */
  protected async onSubmit(): Promise<void> {
    await submitValidForm(this.roomForm, () => this.submitted.emit(this.value()));
  }
}
