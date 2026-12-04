import { Component, input } from '@angular/core';

/**
 * A feature of an item as a tile (pattern resource-details: an amenity): its icon (projected
 * content, decorative) and its words, on the muted surface of the card it is in.
 */
@Component({
  selector: '__prefix__-feature-tile',
  template: `<ng-content /><span>{{ label() }}</span>`,
  host: {
    role: 'listitem',
    class: 'flex items-center gap-3 rounded-card bg-background px-4 py-3 text-body',
  },
})
export class FeatureTile {
  readonly label = input.required<string>();
}
