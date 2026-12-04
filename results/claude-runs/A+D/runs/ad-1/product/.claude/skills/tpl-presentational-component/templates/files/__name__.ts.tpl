import { Component, input } from '@angular/core';

/** Presentational component: receives data through inputs, reports intent through outputs (FE-SPLIT-02). */
@Component({
  selector: '__prefix__-__name__',
  templateUrl: './__name__.html',
})
export class __Name__ {
  readonly heading = input.required<string>();
}
