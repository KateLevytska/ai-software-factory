import { Service, inject } from '@angular/core';
import { ConfirmationService } from 'primeng/api';

/** What a confirmation asks (DEF-UI-14): the action's own word and the word that closes it. */
export interface ConfirmRequest {
  readonly header: string;
  readonly message: string;
  readonly accept: string;
  readonly reject: string;
  /** The action destroys something: its button takes the danger look. */
  readonly danger?: boolean;
}

/** The one way to ask before an action that changes or ends something (FE-PRIME-04, DEF-UI-14). */
@Service()
export class ConfirmService {
  private readonly confirmations = inject(ConfirmationService);

  /** Resolves true when the person confirms; false on the closing button, ×, Escape or outside. */
  ask(request: ConfirmRequest): Promise<boolean> {
    return new Promise(resolve =>
      this.confirmations.confirm({
        header: request.header,
        message: request.message,
        acceptLabel: request.accept,
        rejectLabel: request.reject,
        acceptButtonProps: { severity: request.danger ? 'danger' : undefined },
        rejectButtonProps: { outlined: true },
        closeOnEscape: true,
        dismissableMask: true,
        accept: () => resolve(true),
        reject: () => resolve(false),
      })
    );
  }
}
