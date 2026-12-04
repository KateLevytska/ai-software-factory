import { Component, computed, input, output } from '@angular/core';
import { MenuItem } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Menu } from 'primeng/menu';
import { FactLine } from '@shared/ui/fact-line/fact-line';
import { Icon } from '@shared/ui/icon/icon';
import { RecordCard } from '@shared/ui/record-card/record-card';
import { StatusBadge } from '@shared/ui/status-badge/status-badge';
import { DeskAction } from '../../models/desk-action.enum';
import { DeskCardView } from '../../models/desk-card.model';
import { DESK_CARD_TEXT } from '../../models/reception.constants';

/**
 * A booking at the front desk (tpl-record-grid, BKG-DESK-001): its state on its own line, the
 * period, the facts with their icons and the actions its state allows, the rarer ones in "⋯".
 */
@Component({
  selector: 'ht-desk-booking-card',
  imports: [ButtonDirective, Menu, FactLine, Icon, RecordCard, StatusBadge],
  template: `
    <ht-record-card [heading]="card().heading">
      <ht-status-badge
        cardState
        [status]="card().booking.status"
        [reason]="card().booking.reason"
      />
      @if (card().hotel; as hotel) {
        <ht-fact-line><ht-icon factIcon name="building" />{{ hotel }}</ht-fact-line>
      }
      <ht-fact-line><ht-icon factIcon name="home" />{{ card().room }}</ht-fact-line>
      <ht-fact-line><ht-icon factIcon name="users" />{{ card().guests }}</ht-fact-line>
      <ht-fact-line><ht-icon factIcon name="user" />{{ card().guest }}</ht-fact-line>
      @if (card().phone; as phone) {
        <ht-fact-line>
          <ht-icon factIcon name="phone" />
          <a class="underline" [href]="card().phoneHref">{{ phone }}</a>
        </ht-fact-line>
      }
      <div cardActions class="contents">
        @if (menuItems().length) {
          <button
            pButton
            type="button"
            [text]="true"
            [attr.aria-label]="text.moreActions"
            (click)="menu.toggle($event)"
          >
            <ht-icon name="ellipsis-h" />
          </button>
          <p-menu #menu [model]="menuItems()" [popup]="true" appendTo="body" />
        }
        @for (item of card().actions; track item.action) {
          <button
            pButton
            type="button"
            [outlined]="item.outlined"
            [severity]="item.danger ? 'danger' : undefined"
            [disabled]="busy()"
            (click)="acted.emit(item.action)"
          >
            {{ item.label }}
          </button>
        }
      </div>
    </ht-record-card>
  `,
  host: { class: 'block h-full' },
})
export class DeskBookingCard {
  readonly card = input.required<DeskCardView>();
  readonly busy = input(false);
  readonly acted = output<DeskAction>();

  protected readonly text = DESK_CARD_TEXT;
  protected readonly menuItems = computed<MenuItem[]>(() =>
    this.card().menu.map(item => ({
      label: item.label,
      disabled: this.busy(),
      command: () => this.acted.emit(item.action),
    }))
  );
}
