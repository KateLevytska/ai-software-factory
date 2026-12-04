import { Component, computed, input, output, viewChild } from '@angular/core';
import { Menu as PrimeMenu } from 'primeng/menu';
import type { MenuItem } from 'primeng/api';
import { MenuAction } from '@shared/models/menu-action.model';
import { Icon } from '@shared/ui/icon/icon';
import { findTriggerElement } from '@shared/utils/find-trigger-element.util';
import { MENU_PARTS, MENU_PT } from './menu.constants';

/** What the library's menu is given for an action: its words and icon, and whether it destroys. */
interface MenuEntry extends MenuItem {
  danger: boolean;
}

/**
 * The «⋯» menu of actions (`ht-menu`, PrimeNG `p-menu`): a booking's «Попросити зателефонувати» and
 * «Відхилити з причиною», the destroying one in the danger colour. Shown where it is, or — with
 * `popup` — over the page under the button a screen opens it from (`toggle`). It is a menu the
 * keyboard works: arrows, Home and End move between the actions, Enter and Space choose one, Escape
 * and Tab close the popup and the focus goes back to its button. Choosing an action reports its key.
 */
@Component({
  selector: 'ht-menu',
  imports: [PrimeMenu, Icon],
  templateUrl: './menu.html',
  host: { class: 'contents' },
})
export class Menu {
  readonly items = input.required<readonly MenuAction[]>();
  /** Over the page under a button, opened with `toggle`; otherwise drawn where it is. */
  readonly popup = input(false);
  /** The accessible name of the menu. */
  readonly ariaLabel = input<string>();
  /** The key of the action that was chosen. */
  readonly selected = output<string>();
  /** The popup opened or closed: its button says so with `aria-expanded`. */
  readonly shown = output<void>();
  readonly hidden = output<void>();

  protected readonly parts = MENU_PARTS;
  protected readonly pt = MENU_PT;
  protected readonly model = computed<MenuEntry[]>(() =>
    this.items().map(action => ({
      label: action.label,
      icon: action.icon,
      danger: action.danger ?? false,
      command: () => this.selected.emit(action.key),
    }))
  );
  private readonly menu = viewChild.required(PrimeMenu);

  /** Opens the popup under the button the event came from, or closes it when it is open. */
  toggle(event: Event): void {
    // The library aligns the popup to the event's `currentTarget`: the real button, not a host with no box.
    const fromTrigger = Object.create(event, {
      currentTarget: { value: findTriggerElement(event) },
    }) as Event;
    this.menu().toggle(fromTrigger);
  }
}
