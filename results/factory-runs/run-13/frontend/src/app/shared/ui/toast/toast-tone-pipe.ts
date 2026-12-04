import { Pipe, PipeTransform } from '@angular/core';
import { pickToastTone } from '@shared/utils/pick-toast-tone.util';
import type { ToastTone } from './toast.constants';

/**
 * The look of a message by its severity, for the toast's template (which may not call functions):
 * the one choice `pickToastTone` makes, the same one the message's frame takes.
 */
@Pipe({ name: 'toastTone' })
export class ToastTonePipe implements PipeTransform {
  transform(severity: string | undefined): ToastTone {
    return pickToastTone(severity);
  }
}
