import { Component } from '@angular/core';

/** A fact of a record with its icon (projected `factIcon`, decorative) before the words (projected content). */
@Component({
  selector: 'ht-fact-line',
  template: `
    <span class="shrink-0 text-primary"><ng-content select="[factIcon]" /></span>
    <span><ng-content /></span>
  `,
  host: { class: 'flex items-center gap-2' },
})
export class FactLine {}
