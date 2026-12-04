import { Component, input } from '@angular/core';

/** A label that is an external link when there is an address, plain text otherwise (FE-CQ-03, FE-CQ-05). */
@Component({
  selector: 'fc-maybe-link',
  template: `
    @if (url(); as href) {
      <a class="text-link" [href]="href" target="_blank" rel="noopener">{{ label() }}</a>
    } @else {
      {{ label() }}
    }
  `,
})
export class MaybeLink {
  readonly url = input<string | null | undefined>(null);
  readonly label = input.required<string>();
}
