import { Component, input, output } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ListView } from '@shared/models/list-view.enum';
import type { SelectOption } from '@shared/models/select-option.model';
import { Button } from '@shared/ui/button/button';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { SelectField } from '@shared/ui/select-field/select-field';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { BOOKING_CHANGE_TEXT } from '../../models/booking-change.constants';

/**
 * The choice of the city step or the hotel step (UC-9): a select of what the API offers, with the
 * loading, failed (with a retry) and nothing-offered states of every read (FE-ERR-02). It reports the
 * value picked and the retry; the page reads.
 */
@Component({
  selector: 'ht-change-choice',
  imports: [Button, EmptyState, ErrorState, SelectField, SkeletonCard],
  templateUrl: './change-choice.html',
  host: { class: 'contents' },
})
export class ChangeChoice {
  readonly view = input.required<ListView>();
  readonly label = input.required<string>();
  readonly options = input.required<readonly SelectOption[]>();
  readonly value = input<string | null>(null);
  /** The words of «nothing is offered»: its heading and what to do. */
  readonly emptyTitle = input('');
  readonly emptyHint = input('');
  readonly filter = input(false);
  readonly picked = output<string | null>();
  readonly retried = output();

  protected readonly text = BOOKING_CHANGE_TEXT;
  protected readonly listViews = ListView;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly skeletonVariant = SkeletonCardVariant.Default;
}
