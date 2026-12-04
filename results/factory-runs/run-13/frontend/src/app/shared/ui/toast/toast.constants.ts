import { MENU_TEXT } from '@shared/models/menu.constants';
import { NOTICE_ICON_CLASS } from '@shared/models/notice-icon.constants';
import { ToastSeverity } from '@shared/models/toast-severity.enum';

/** Texts of `ht-toast` (FE-TEXT-01), in the language of `identity.locale`. */
export const TOAST_TEXT = {
  close: MENU_TEXT.close,
} as const;

/** What differs between the two kinds of message, as the templates draw them (FE-UI-05): one entry per variant, never merged. */
export interface ToastTone {
  /** The classes of the `message` part. */
  readonly message: string;
  /** The message is announced politely (`status`) or at once (`alert`). */
  readonly role: string;
  readonly ariaLive: string;
  /** The brand's icon and its classes. */
  readonly icon: string;
  readonly iconClass: string;
}

const MESSAGE = 'flex w-80 max-w-full items-start gap-3 border bg-canvas p-4 on-canvas shadow-lg';

export const TOAST_TONES: Record<ToastSeverity, ToastTone> = {
  [ToastSeverity.Success]: {
    message: `${MESSAGE} border-success`,
    role: 'status',
    ariaLive: 'polite',
    icon: 'check-circle',
    iconClass: NOTICE_ICON_CLASS.plain,
  },
  [ToastSeverity.Error]: {
    message: `${MESSAGE} border-danger`,
    role: 'alert',
    ariaLive: 'assertive',
    icon: 'exclamation-triangle',
    iconClass: NOTICE_ICON_CLASS.refusal,
  },
};

/** The parts both kinds share (`data-pt`). */
export const TOAST_PARTS = {
  root: 'flex flex-col gap-2',
  messageText: 'flex min-w-0 flex-1 flex-col gap-0.5',
  summary: 'text-body font-semibold text-text',
  detail: 'text-body-sm text-text-secondary',
  closeButton:
    'grid size-control shrink-0 place-items-center rounded-control text-text hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-focus',
} as const;
