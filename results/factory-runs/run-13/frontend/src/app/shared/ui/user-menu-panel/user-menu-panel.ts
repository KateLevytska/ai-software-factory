import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LAYOUT_LINKS } from '@core/layout/layout.config';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { UserMenuPanelVariant } from '@shared/models/user-menu-panel-variant.enum';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The panel of the user icon (`ht-user-menu-panel`): the first and last name with the role in
 * brackets, the e-mail, «Мій профіль» and «Вийти». The default variant is the framed popover, `inline`
 * the same content inside the menu below `nav`. The name, the role and the e-mail are the variables
 * of the template (DEF-DS-06); the page decides what the two actions do.
 */
@Component({
  selector: 'ht-user-menu-panel',
  imports: [Icon, RouterLink],
  templateUrl: './user-menu-panel.html',
  host: { class: 'contents' },
})
export class UserMenuPanel {
  readonly variant = input(UserMenuPanelVariant.Default);
  readonly fullName = input.required<string>();
  /** The role in words, in the product's language. */
  readonly role = input.required<string>();
  readonly email = input.required<string>();
  /** The profile link was followed. */
  readonly profileOpened = output<void>();
  readonly signOutRequested = output<void>();

  protected readonly text = MENU_TEXT;
  protected readonly profileLink = LAYOUT_LINKS.profile;
  protected readonly isInline = computed(() => this.variant() === UserMenuPanelVariant.Inline);
}
