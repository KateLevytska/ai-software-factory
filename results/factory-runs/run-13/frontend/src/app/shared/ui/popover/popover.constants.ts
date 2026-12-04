import { PANEL_CONTENT_CLASS } from '@shared/models/panel-content.constants';

/** The classes of the parts of `ht-popover` (`data-pt`) as its template draws them (FE-UI-05). */
export const POPOVER_PARTS = {
  root: 'w-80 max-w-full border border-border bg-canvas on-canvas shadow-lg',
  content: PANEL_CONTENT_CLASS,
} as const;

/**
 * The library's own frame is taken off (`unstyled`): the template draws the panel. What stays is the
 * position the library aligns the panel with (`absolute`) and a small gap under the trigger.
 */
const OVERLAY_POSITION = 'absolute mt-1';

/** What the focus can go to inside the panel: its fields, buttons and links. */
export const POPOVER_FOCUSABLE_CONTROL =
  'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href]';

/** The pass-through of the library's popover: the template's parts, the panel placed as an overlay. */
export const POPOVER_PT = {
  root: { class: `${OVERLAY_POSITION} ${POPOVER_PARTS.root}` },
  content: { class: POPOVER_PARTS.content },
} as const;
