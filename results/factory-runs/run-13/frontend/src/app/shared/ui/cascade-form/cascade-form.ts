import { Component } from '@angular/core';
import { CASCADE_FORM_TEXT } from './cascade-form.constants';

/**
 * The frame of the change form (`ht-cascade-form`, UC-9; the front desk reuses it): the steps
 * (`ht-step`, the content) one under another and beside them — under them on phones — the new price
 * (slot `summary`), a notice (slot `notice`) and the way back and the action (slots `back`, `actions`).
 * The host has no box of its own.
 */
@Component({
  selector: 'ht-cascade-form',
  templateUrl: './cascade-form.html',
  host: { class: 'contents' },
})
export class CascadeForm {
  protected readonly text = CASCADE_FORM_TEXT;
}
