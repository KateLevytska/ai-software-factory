import { Component, input } from '@angular/core';

/**
 * A record of a work list (pattern staff-desk: a booking at the front desk, reference-frontend
 * reservation-card) on a 70 % opaque surface: its state on its own line above (projected
 * `cardState`), its heading, its facts (projected content: fact lines, each fact on its own line
 * with its own icon — a phone too) and its actions at the foot (projected `cardActions`: full
 * width, one under another on phones). It fills its cell, so the cards of a row are one height.
 */
@Component({
  selector: '__prefix__-record-card',
  templateUrl: './record-card.html',
  host: { class: 'block h-full' },
})
export class RecordCard {
  readonly heading = input.required<string>();
}
