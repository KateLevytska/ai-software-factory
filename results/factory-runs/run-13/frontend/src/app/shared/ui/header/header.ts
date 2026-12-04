import { Component, output } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { BrandLogo } from '@shared/ui/brand-logo/brand-logo';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The header on its own surface (`ht-header`): the logo, the menu and the actions. The menu items
 * (`ht-nav-link`, slot `nav`) show from the `nav` width; below it they hide behind the menu button,
 * which asks for the menu (`menuRequested`). The actions are the slot `actions`: a visitor's
 * «Увійти», or the bell and the user menu of a signed-in user. The host has no box of its own, so the
 * `header` sticks to the top of the page frame.
 */
@Component({
  selector: 'ht-header',
  imports: [BrandLogo, Button, Icon],
  templateUrl: './header.html',
  host: { class: 'contents' },
})
export class Header {
  /** The menu button was pressed (below the `nav` width). */
  readonly menuRequested = output<void>();

  protected readonly text = MENU_TEXT;
  protected readonly iconVariant = ButtonVariant.Icon;
}
