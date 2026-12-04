import { Component, input } from '@angular/core';

/** A request's failure in the page's words (FE-ERR-03): announced, shown only while there is one. */
@Component({
  selector: 'ht-alert-message',
  template: `
    @if (text(); as message) {
      <p class="text-danger" role="alert">{{ message }}</p>
    }
  `,
})
export class AlertMessage {
  readonly text = input<string | null>(null);
}
