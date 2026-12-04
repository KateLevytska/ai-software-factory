import { Component, input, output } from '@angular/core';
import { __NAME___LIST_TEXT } from '../../models/__name__-list.constants';
import { __Name__Item } from '../../models/__name__-list.model';

/** Card of one __name__ item; reports selection through an output (FE-SPLIT-02). */
@Component({
  selector: '__prefix__-__name__-card',
  templateUrl: './__name__-card.html',
  host: { class: 'block h-full' },
})
export class __Name__Card {
  readonly item = input.required<__Name__Item>();
  readonly selected = output<string>();

  protected readonly text = __NAME___LIST_TEXT;
}
