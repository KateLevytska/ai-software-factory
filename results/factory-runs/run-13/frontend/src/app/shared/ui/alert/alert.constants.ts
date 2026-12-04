import { AlertVariant } from '@shared/models/alert-variant.enum';
import { NOTICE_ICON_CLASS } from '@shared/models/notice-icon.constants';

/** What a variant of `ht-alert` draws (FE-UI-05). */
export interface AlertParts {
  readonly role: string;
  readonly root: string;
  readonly icon: string;
  readonly iconClass: string;
}

/** The parts of each variant of `ht-alert`, as its templates draw them: one list per variant, never merged. */
export const ALERT_PARTS: Record<AlertVariant, AlertParts> = {
  [AlertVariant.Default]: {
    role: 'alert',
    root: 'flex items-start gap-3 rounded-control border border-danger bg-canvas p-3 text-body on-canvas text-text',
    icon: 'exclamation-triangle',
    iconClass: NOTICE_ICON_CLASS.refusal,
  },
  [AlertVariant.Info]: {
    role: 'status',
    root: 'flex items-start gap-3 rounded-control border border-primary bg-canvas p-3 text-body on-canvas text-text',
    icon: 'check-circle',
    iconClass: NOTICE_ICON_CLASS.plain,
  },
};
