import { Component, computed, input } from '@angular/core';
import { Textarea } from 'primeng/textarea';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BaseTextControl } from '../base-text-control/base-text-control';
import { TEXT_AREA_PARTS } from './text-area.constants';

/**
 * A multi-line field for Signal Forms (`ht-text-area`): a PrimeNG `pTextarea` without resize, at most
 * `maxLength` characters with a visible counter (DEF-FLD-06). The limit is the long text's own
 * (`fields.longTextMaxLength`) unless the field has another (a room's description).
 */
@Component({
  selector: 'ht-text-area',
  imports: [Textarea],
  templateUrl: './text-area.html',
  host: { class: 'contents' },
})
export class TextArea extends BaseTextControl {
  /** The field's own limit, or the form's `maxLength` rule through `[formField]`; a form that sets none (`undefined`) leaves the long text's. */
  readonly maxLength = input<number | undefined>(PRODUCT_CONFIG.fields.longTextMaxLength);

  protected readonly limit = computed(
    () => this.maxLength() ?? PRODUCT_CONFIG.fields.longTextMaxLength
  );

  protected readonly parts = TEXT_AREA_PARTS;
}
