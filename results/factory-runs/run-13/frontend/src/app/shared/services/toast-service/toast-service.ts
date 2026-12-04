import { Service, inject } from '@angular/core';
import { MessageService } from 'primeng/api';
import { ToastSeverity } from '@shared/models/toast-severity.enum';

/** What a message may add to its title. */
export interface ToastOptions {
  /** A line under the title. */
  readonly detail?: string;
  /** The `ht-toast` that shows it; none: the one of the root. */
  readonly key?: string;
  /** Stays until it is closed, instead of going away by itself. */
  readonly sticky?: boolean;
}

/**
 * The one place that shows a toast (FE-PRIME-04): a done message or an error message in `ht-toast`.
 * A page calls it with its own words (FE-TEXT-01); a presentational component emits an output instead.
 */
@Service()
export class ToastService {
  private readonly messages = inject(MessageService);

  /** Shows what was done. */
  showSuccess(summary: string, options: ToastOptions = {}): void {
    this.show(ToastSeverity.Success, summary, options);
  }

  /** Shows what failed and what to do. */
  showError(summary: string, options: ToastOptions = {}): void {
    this.show(ToastSeverity.Error, summary, options);
  }

  /** Takes back the messages of one `ht-toast` (the root's when no key). */
  clear(key?: string): void {
    this.messages.clear(key);
  }

  private show(severity: ToastSeverity, summary: string, options: ToastOptions): void {
    this.messages.add({ severity, summary, ...options });
  }
}
