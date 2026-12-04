import { Component, input, output } from '@angular/core';
import { ADMIN_LIST_CONFIG } from '@shared/config/admin-list.config';
import type { AdminListStatesText } from '@shared/models/admin-list-states-text.model';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ListView } from '@shared/models/list-view.enum';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { listRange } from '@shared/utils/list-range.util';
import { Button } from '../button/button';
import { EmptyState } from '../empty-state/empty-state';
import { ErrorState } from '../error-state/error-state';
import { Icon } from '../icon/icon';
import { LinkButton } from '../link-button/link-button';
import { SkeletonCard } from '../skeleton-card/skeleton-card';

/**
 * The states of an admin's list that are not the list (FE-ERR-02, DEF-UI-12): skeleton rows while it
 * loads, the empty state with «Додати» and the failed state with «Повторити». The page puts the list
 * itself in as the content, while `view` is loaded.
 */
@Component({
  selector: 'ht-admin-list-states',
  imports: [Button, EmptyState, ErrorState, Icon, LinkButton, SkeletonCard],
  templateUrl: './admin-list-states.html',
  host: { class: 'contents' },
})
export class AdminListStates {
  readonly view = input.required<ListView>();
  readonly texts = input.required<AdminListStatesText>();
  /** Where «Додати» leads: the router commands of the form of a new item. */
  readonly addLink = input.required<readonly string[]>();
  readonly retry = output();

  protected readonly views = ListView;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly rowSkeleton = SkeletonCardVariant.Row;
  protected readonly skeletons = listRange(1, ADMIN_LIST_CONFIG.skeletonCount);
}
