import { Component } from '@angular/core';

/**
 * The end of an admin's form on glass (`ht-form-actions`), under every section: «Назад» and the
 * one filled «Зберегти» go in as content, one under the other on phones («Зберегти» on top) and in a
 * row at the end from `sm`. The host has no box of its own.
 */
@Component({
  selector: 'ht-form-actions',
  templateUrl: './form-actions.html',
  host: { class: 'contents' },
})
export class FormActions {}
