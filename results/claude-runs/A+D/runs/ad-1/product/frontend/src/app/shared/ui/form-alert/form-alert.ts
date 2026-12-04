import { Component, computed, input } from '@angular/core';
import { RequestState } from '@core/errors/request-state';

/**
 * What a form says when its request failed (FE-ERR-03, FE-ERR-05): the page's text for the failure,
 * or, when the server named fields, that those fields need a look.
 */
@Component({
  selector: 'ht-form-alert',
  template: `
    @if (shown(); as text) {
      <p class="text-danger" role="alert">{{ text }}</p>
    }
  `,
})
export class FormAlert {
  readonly request = input.required<RequestState>();
  /** Said when the server refused fields of the form. */
  readonly fieldsText = input('Перевірте поля форми й виправте позначені значення.');

  protected readonly shown = computed(() => {
    const request = this.request();
    const named = Object.keys(request.fieldErrors()).length > 0;
    return request.message() ?? (named ? this.fieldsText() : null);
  });
}
