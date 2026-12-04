import { DialogVariant } from '@shared/models/dialog-variant.enum';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { PANEL_CONTENT_CLASS } from '@shared/models/panel-content.constants';

/** Texts of `ht-dialog` (FE-TEXT-01), in the language of `identity.locale`. */
export const DIALOG_TEXT = {
  close: MENU_TEXT.close,
} as const;

/** The classes of the parts of one variant of `ht-dialog` (`data-pt`), as its template draws them (FE-UI-05). */
export interface DialogParts {
  readonly mask: string;
  readonly root: string;
  readonly header: string;
  readonly title: string;
  readonly closeButton: string;
  readonly content: string;
  readonly footer: string;
}

const MASK = 'flex items-center justify-center bg-scrim/70 p-4';
const HEADER = 'flex items-start justify-between gap-4 border-b border-border p-4';
const TITLE = 'font-heading text-lead text-text';
const CLOSE_BUTTON =
  'grid size-control shrink-0 place-items-center rounded-control text-text hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary/20';
const FOOTER = 'flex flex-col-reverse gap-2 border-t border-border p-4 sm:flex-row sm:justify-end';

/** The parts of each variant: one list per variant, never merged. */
export const DIALOG_PARTS: Record<DialogVariant, DialogParts> = {
  [DialogVariant.Default]: {
    mask: MASK,
    root: 'flex w-full max-w-lg flex-col border border-border bg-canvas on-canvas shadow-lg',
    header: HEADER,
    title: TITLE,
    closeButton: CLOSE_BUTTON,
    content: PANEL_CONTENT_CLASS,
    footer: FOOTER,
  },
  [DialogVariant.Wide]: {
    mask: MASK,
    root: 'flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col border border-border bg-canvas on-canvas shadow-lg',
    header: HEADER,
    title: TITLE,
    closeButton: CLOSE_BUTTON,
    content: 'flex min-h-0 flex-col gap-4 overflow-y-auto p-4 text-body text-text',
    footer: FOOTER,
  },
};

/**
 * The library's own style for a dialog shown where it is, in the flow, instead of over the page (the
 * gallery draws every variant at once): its mask is not fixed to the screen.
 */
export const IN_FLOW_DIALOG_MASK_STYLE: Readonly<Record<string, string>> = { position: 'relative' };
