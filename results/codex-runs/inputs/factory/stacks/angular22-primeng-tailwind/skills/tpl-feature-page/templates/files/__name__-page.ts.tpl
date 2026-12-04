import { Component } from '@angular/core';
import { __NAME___TEXT } from './models/__name__.constants';

/** Routed page of the __name__ feature: owns data loading and state (FE-SPLIT-01). */
@Component({
  selector: '__prefix__-__name__-page',
  templateUrl: './__name__-page.html',
})
export class __Name__Page {
  protected readonly text = __NAME___TEXT;
}
