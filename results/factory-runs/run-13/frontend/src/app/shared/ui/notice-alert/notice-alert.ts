import { Component, input } from '@angular/core';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import type { AlertNotice } from '@shared/models/alert-notice.model';
import { Alert } from '@shared/ui/alert/alert';

/**
 * The alert of a form or a step with what it says (`ht-alert` with its title and words): shown while
 * there is something to say, nothing otherwise. A failure unless the notice names another kind.
 */
@Component({
  selector: 'ht-notice-alert',
  imports: [Alert],
  templateUrl: './notice-alert.html',
  host: { class: 'contents' },
})
export class NoticeAlert {
  readonly notice = input<AlertNotice | null>(null);

  protected readonly failure = AlertVariant.Default;
}
