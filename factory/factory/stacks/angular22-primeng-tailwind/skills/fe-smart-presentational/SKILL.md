---
name: fe-smart-presentational
description: Splits a screen into one smart routed page that owns data and state, and presentational children that only take inputs and emit outputs. Use when building a page, adding a child component, or when a child starts needing data or navigation.
---

# Smart page, presentational children

Rules: FE-SPLIT-01 … FE-SPLIT-04.

## The split

|                                                   | Page (`*-page.ts`)                  | Child (`components/`, `shared/ui/`)       |
| ------------------------------------------------- | ----------------------------------- | ----------------------------------------- |
| Injects data services, `Router`, `ActivatedRoute` | yes                                 | **no** (FE-SPLIT-02)                      |
| Holds loading, error and selection state          | yes                                 | only local UI state (open/closed, hover)  |
| Talks to the server                               | yes, via services                   | never                                     |
| Communicates                                      | passes inputs down, handles outputs | `input()` in, `output()` out              |
| Opens dialogs                                     | yes, and handles the result         | renders dialog content only (FE-SPLIT-04) |

A child that "needs" data asks for it through an input; a child that wants something to happen emits an output and lets the page act.

## Example

```ts
// feature/order-history/order-history-page.ts
@Component({
  selector: 'acme-order-history-page',
  imports: [OrderFilter, OrdersList],
  templateUrl: './order-history-page.html',
})
export class OrderHistoryPage {
  private readonly ordersService = inject(OrdersService);

  protected readonly filter = signal<OrderFilterValue>({ status: OrderStatusFilter.All });
  protected readonly orders = this.ordersService.createOrdersResource(this.filter);

  /** The cancel request's state: busy, its message in the page's words (FE-ERR-05). */
  protected readonly cancelling = new RequestState();

  protected cancel(orderId: string): void {
    this.cancelling.run(this.ordersService.cancel(orderId), {
      texts: { fallback: text.cancelFailed },
      done: () => this.orders.reload(),
    });
  }
}
```

```html
<acme-order-filter [value]="filter()" (valueChange)="filter.set($event)" />
<acme-orders-list
  [orders]="orders.value() ?? []"
  [loading]="orders.isLoading()"
  (cancelRequested)="cancel($event)"
/>
```

`OrderFilter` and `OrdersList` inject nothing from the data layer.

## Allowed in a child

Pure UI services only when the interaction is purely visual (e.g. a tooltip service). Prefer an output even then (FE-SPLIT-03). Toasts about the result of an action belong to the page.

## Smell to watch for

The reference `reservations-list.ts` injected five services, `Router` and `ActivatedRoute`, and held about 30 signals. When a child grows like that, it is a page in disguise: move the data work up and split the view.
