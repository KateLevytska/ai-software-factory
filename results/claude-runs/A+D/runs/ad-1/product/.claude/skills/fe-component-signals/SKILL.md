---
name: fe-component-signals
description: Defines the canonical shape of an Angular 22 component on this stack - signal inputs and outputs, signal state, inject(), built-in control flow and the default OnPush change detection. Use whenever writing or changing any component or directive.
---

# Component shape

Rules: FE-COMP-01 … FE-COMP-09.

## Canonical component

```ts
import { Component, LOCALE_ID, computed, inject, input, output } from '@angular/core';
import { formatPrice } from '@shared/utils/format-price.util';
import { OrderViewModel } from '../../models/order.model';
import { OrderStatus } from '../../models/order-status.enum';
import { ORDER_HISTORY_TEXT } from '../../models/order-history.constants';

/** Shows one order with its total and a cancel action. */
@Component({
  selector: 'acme-order-card',
  templateUrl: './order-card.html',
})
export class OrderCard {
  readonly order = input.required<OrderViewModel>();
  readonly compact = input(false);
  readonly cancelRequested = output<string>();

  private readonly locale = inject(LOCALE_ID);
  protected readonly text = ORDER_HISTORY_TEXT;
  // The one price formatter, in the currency the API returns (FE-TEXT-06): never the currency pipe.
  protected readonly total = computed(() =>
    formatPrice(this.order().total, this.order().currency, this.locale)
  );
  protected readonly canCancel = computed(() => this.order().status === OrderStatus.Pending);

  protected cancel(): void {
    this.cancelRequested.emit(this.order().id);
  }
}
```

```html
<article class="flex flex-col gap-2 rounded-control border border-border p-4">
  <h3 class="text-lead">{{ order().title }}</h3>
  <p class="text-body text-text-secondary">{{ total() }}</p>
  @if (canCancel()) {
    <button type="button" class="self-start text-link" (click)="cancel()">{{ text.cancel }}</button>
  }
</article>
```

## Checklist

- No `standalone: true` and no `changeDetection` in the decorator: both are Angular 22 defaults (standalone, `OnPush`). `ChangeDetectionStrategy.Eager` is forbidden (FE-COMP-01, FE-COMP-02).
- `input()`, `input.required<T>()`, `output<T>()`, `model<T>()` only; never `@Input`, `@Output`, `EventEmitter` (FE-COMP-03).
- Values that change over time are signals; derived reactive state is `computed` or `linkedSignal`, never an `effect` that writes another signal. Immutable UI text, enums and configuration may be ordinary `readonly` fields; do not wrap a constant in a signal (FE-COMP-04, FE-COMP-09).
- `inject()` for dependencies; a constructor exists only to register an `effect()` (FE-COMP-05).
- `@if`, `@for (x of xs(); track x.id)`, `@switch`, `@defer`, `@let`; `[class.x]` instead of `ngClass` (FE-COMP-06).
- Members the template uses are `protected`; public API is the inputs and outputs only.
- No component stylesheet unless Tailwind cannot express it; at most one `styleUrl` (FE-COMP-07).
- Over 250 lines of TypeScript or 150 of template means split it (FE-COMP-08).

## Don't

```ts
@Component({ standalone: true, changeDetection: ChangeDetectionStrategy.Eager }) // FE-COMP-01/02
export class TablesList {
  @Input() tables: Table[] = []; // FE-COMP-03
  hasFiltered = false; // FE-COMP-04: plain mutable field read by template
  constructor(@Inject(WINDOW) private w: Window) {} // FE-COMP-05
}
```
