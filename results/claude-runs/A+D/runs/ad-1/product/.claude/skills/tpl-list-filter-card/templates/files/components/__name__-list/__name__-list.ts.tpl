import { Component, input, output } from '@angular/core';
import { __Name__Card } from '../__name__-card/__name__-card';
import { __NAME___LIST_TEXT } from '../../models/__name__-list.constants';
import { __Name__Item } from '../../models/__name__-list.model';

/** Skeleton cards shown while the list loads: a grid's loading state is its shape, never a bare line (DEF-UI-12). */
const SKELETON_CARDS = 3;

/** Grid of __name__ cards with loading (skeleton cards) and empty states (FE-ERR-02, DEF-UI-12). */
@Component({
  selector: '__prefix__-__name__-list',
  imports: [__Name__Card],
  templateUrl: './__name__-list.html',
})
export class __Name__List {
  readonly items = input.required<readonly __Name__Item[]>();
  readonly loading = input(false);
  readonly selected = output<string>();

  protected readonly text = __NAME___LIST_TEXT;
  protected readonly skeletons = Array.from({ length: SKELETON_CARDS }, (_, index) => index);
}
