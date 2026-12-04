import { MobileMenuVariant } from '@shared/models/mobile-menu-variant.enum';

/** The classes of the parts of `ht-mobile-menu` (`data-pt`) as the template draws them, per variant (FE-UI-05). */
export interface MobileMenuParts {
  readonly root: string;
  readonly header: string;
  readonly content: string;
  readonly footer: string;
}

/**
 * The header and the footer are the template's. The library's own padding of the header is taken off
 * (`py-0`) so the template's `h-16` holds the close button.
 */
const HEADER =
  'flex h-16 items-center justify-between border-b border-border px-4 py-0 [&_img]:h-8 [&_img]:w-auto';
const CONTENT =
  'flex flex-1 flex-col p-4 [&>a]:flex [&>a]:min-h-control [&>a]:items-center [&>a]:border-l-2 [&>a]:border-transparent [&>a]:px-3 [&>a]:text-lead [&>a]:text-text [&>a]:hover:bg-primary/10 [&>a]:aria-[current=page]:border-primary';
const FOOTER = 'border-t border-border p-4';

/** The parts of each variant: the whole screen up to `ui.menu.fullScreenMaxPx`, a half-width panel above it. */
export const MOBILE_MENU_PARTS: Record<MobileMenuVariant, MobileMenuParts> = {
  [MobileMenuVariant.Default]: {
    root: 'flex w-full flex-col bg-canvas on-canvas',
    header: HEADER,
    content: CONTENT,
    footer: FOOTER,
  },
  [MobileMenuVariant.Drawer]: {
    root: 'ml-auto flex w-1/2 flex-col bg-canvas on-canvas',
    header: HEADER,
    content: CONTENT,
    footer: FOOTER,
  },
};

/**
 * The library's own style for a menu shown where it is, in the flow, instead of over the page (the
 * gallery draws both variants side by side): not fixed. The gallery's cell gives it its height.
 */
export const IN_FLOW_MENU_STYLE: Readonly<Record<string, string>> = { position: 'relative' };

/** What the focus can go to inside the menu: its buttons and links, never the library's hidden trap elements. */
export const MENU_FOCUSABLE_CONTROL = 'button:not([disabled]), a[href]';
