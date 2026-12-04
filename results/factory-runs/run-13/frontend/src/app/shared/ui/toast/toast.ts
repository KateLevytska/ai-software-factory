import { Component, input } from '@angular/core';
import { Toast as PrimeToast } from 'primeng/toast';
import { Icon } from '@shared/ui/icon/icon';
import { pickToastTone } from '@shared/utils/pick-toast-tone.util';
import { TOAST_PARTS, TOAST_TEXT } from './toast.constants';
import { ToastTonePipe } from './toast-tone-pipe';

/**
 * The design system's toast (`ht-toast`, PrimeNG `p-toast`): a message that goes away by itself — a
 * title, an optional detail and a close button — in the done look or the error look by its severity
 * (`ToastService` shows them). The library draws the message's frame, the timer and the closing; the
 * message's inside is drawn here so its icons are the brand's (FE-PRIME-05), not the library's. One
 * toast lives in the root; a screen that shows its own passes a `key`.
 */
@Component({
  selector: 'ht-toast',
  imports: [PrimeToast, Icon, ToastTonePipe],
  templateUrl: './toast.html',
  host: { class: 'contents' },
})
export class Toast {
  /** Only the messages sent with this key are shown here; none: those sent without one. */
  readonly key = input<string>();

  protected readonly text = TOAST_TEXT;
  protected readonly parts = TOAST_PARTS;
  protected readonly passThrough = {
    root: { class: TOAST_PARTS.root },
    message: ({ instance }: { instance: { message(): { severity?: string } } }) => {
      const tone = pickToastTone(instance.message().severity);
      return { class: tone.message, role: tone.role, 'aria-live': tone.ariaLive };
    },
  };
}
