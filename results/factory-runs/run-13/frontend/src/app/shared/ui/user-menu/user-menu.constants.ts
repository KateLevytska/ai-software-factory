/**
 * The popover's own frame is taken off (`unstyled`): the panel's template draws its frame, border and
 * shadow. What stays is the position the library aligns and a small gap under the icon.
 */
export const USER_MENU_POPOVER_PT = { root: { class: 'absolute mt-1' } } as const;

/** The classes of the user icon's button, as the template of `ht-user-menu` draws it (FE-UI-05). */
export const USER_MENU_TRIGGER_CLASS =
  'grid size-control place-items-center rounded-badge border border-border bg-canvas text-text on-canvas hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/** The pointer type of a mouse: only it opens the menu by hover, a finger taps (DEF-UI-03). */
export const MOUSE_POINTER = 'mouse';

/** A click's `detail` is the number of clicks: 0 for the one a key (Enter, Space) makes. */
export const KEYBOARD_CLICK_DETAIL = 0;

/** The panel's first item: where the focus goes when it is opened with the keyboard. */
export const FIRST_MENU_ITEM = '[role="menuitem"]';
