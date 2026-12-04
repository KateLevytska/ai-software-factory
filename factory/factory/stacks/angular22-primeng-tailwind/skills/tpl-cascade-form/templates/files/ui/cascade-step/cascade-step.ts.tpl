import { Component, input } from '@angular/core';

/**
 * One step of a cascading form (e.g. a booking: location; party size and dates; resource; unit): a titled
 * group that appears once the steps before it are done; its fields are the projected content.
 */
@Component({
  selector: '__prefix__-cascade-step',
  templateUrl: './cascade-step.html',
})
export class CascadeStep {
  readonly label = input.required<string>();
  readonly open = input.required<boolean>();
}
