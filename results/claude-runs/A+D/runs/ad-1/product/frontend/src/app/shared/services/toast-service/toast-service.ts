import { Service, inject } from '@angular/core';
import { MessageService } from 'primeng/api';

/** The one way to show a toast (FE-PRIME-04): a success or an error, in the page's words. */
@Service()
export class ToastService {
  private readonly messages = inject(MessageService);

  showSuccess(text: string): void {
    this.messages.add({ severity: 'success', summary: text });
  }

  showError(text: string): void {
    this.messages.add({ severity: 'error', summary: text });
  }
}
