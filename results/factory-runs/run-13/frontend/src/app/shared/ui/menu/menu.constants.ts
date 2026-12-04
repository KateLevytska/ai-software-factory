/**
 * The classes of the parts of `ht-menu` (`data-pt`) as its template draws them (FE-UI-05): the frame
 * (`root`), the list, and the row of an action (`itemLink`, in the danger colour for the one that
 * destroys). The library draws the item and its label; the row's content is the icon and the words.
 */
export const MENU_PARTS = {
  root: 'w-56 border border-border bg-canvas py-1 on-canvas shadow-lg',
  list: 'flex flex-col',
  itemLink:
    'flex min-h-control w-full items-center gap-3 px-4 text-left text-body text-text hover:bg-primary/10',
  itemLinkDanger:
    'flex min-h-control w-full items-center gap-3 px-4 text-left text-body text-danger hover:bg-danger-soft',
} as const;

/**
 * What the library's own look adds under the template's, taken off: its least width, the list's
 * padding and gap, and each row's background, corners and (for the row the keyboard is on) fill. The
 * row the keyboard is on gets the template's focus ring instead.
 */
const FOCUSED_ROW = '[&.p-focus>div]:outline-2 [&.p-focus>div]:outline-focus';

/** The pass-through of the library's menu: the template's parts, the library's own look off. */
export const MENU_PT = {
  root: { class: `min-w-0 ${MENU_PARTS.root}` },
  list: { class: `gap-0 p-0 ${MENU_PARTS.list}` },
  item: { class: FOCUSED_ROW },
  itemContent: { class: 'rounded-none bg-transparent' },
} as const;
