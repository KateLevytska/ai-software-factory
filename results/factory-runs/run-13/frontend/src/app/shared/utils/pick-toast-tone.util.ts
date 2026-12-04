import { ToastSeverity } from '@shared/models/toast-severity.enum';
import { TOAST_TONES, type ToastTone } from '@shared/ui/toast/toast.constants';

/** The look of a message by its severity: an error is the error one, every other message is a done one. */
export function pickToastTone(severity: string | undefined): ToastTone {
  return severity === ToastSeverity.Error
    ? TOAST_TONES[ToastSeverity.Error]
    : TOAST_TONES[ToastSeverity.Success];
}
