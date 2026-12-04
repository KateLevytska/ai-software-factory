import { Component, computed, input, output } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { CHANGE_FORM_TEXT } from '@shared/models/change-form.constants';
import { ChangeView } from '../../models/change-view.enum';
import { Button } from '@shared/ui/button/button';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { LinkButton } from '@shared/ui/link-button/link-button';

/**
 * What a change page shows instead of the form (UC-9, UC-17): the booking is not the person's (404),
 * it could not be read (with a retry), or it can no longer be changed (BKG-LC-002). The approved
 * mockup draws all three as an error state; «Назад» leads to the page's list, and the hints are the
 * page's, since the customer and the front desk say them differently.
 */
@Component({
  selector: 'ht-change-unavailable',
  imports: [Button, ErrorState, LinkButton],
  templateUrl: './change-unavailable.html',
  host: { class: 'contents' },
})
export class ChangeUnavailable {
  readonly view = input.required<ChangeView>();
  readonly backLink = input.required<readonly string[]>();
  readonly notFoundHint = input.required<string>();
  readonly windowClosedHint = input.required<string>();
  readonly retried = output();

  protected readonly text = CHANGE_FORM_TEXT;
  protected readonly views = ChangeView;
  protected readonly secondary = ButtonVariant.Secondary;

  /** The title and hint of a booking that cannot be changed: not found (404) or past its window. */
  protected readonly reason = computed(() =>
    this.view() === ChangeView.NotFound
      ? { title: this.text.notFoundTitle, hint: this.notFoundHint() }
      : { title: this.text.windowClosedTitle, hint: this.windowClosedHint() }
  );
}
