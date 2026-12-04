import { computed, linkedSignal, type Signal } from '@angular/core';
import { readBrandItemKey } from '@contracts';
import { readBrandTicks, writeBrandTicks } from '@shared/utils/brand-ticks-storage.util';

/** A row of the brand card with the item it approves (null: nothing to approve there) and its tick. */
export type TickedRow<T> = T & { readonly item: string | null; readonly isTicked: boolean };

/**
 * The person's ticks on the brand card (run-8 BUG-38): one per item as it is now, kept in the
 * browser under the card's key. Created in a component's field, so its signals live with it.
 */
export class BrandTicks {
  private readonly items: Signal<readonly string[]>;
  private readonly key: Signal<string>;
  private readonly itemByKey: Signal<ReadonlyMap<string, string>>;
  private readonly ticks;
  /** The items ticked, as they are now; a tick of a changed item does not count. */
  readonly ticked: Signal<readonly string[]>;
  readonly allTicked: Signal<boolean>;

  constructor(items: Signal<readonly string[]>, key: Signal<string>) {
    this.items = items;
    this.key = key;
    this.itemByKey = computed(() => new Map(items().map(item => [readBrandItemKey(item), item])));
    this.ticks = linkedSignal<string, ReadonlySet<string>>({
      source: key,
      computation: storageKey => new Set(readBrandTicks(storageKey)),
    });
    this.ticked = computed(() => this.items().filter(item => this.ticks().has(item)));
    this.allTicked = computed(() => this.ticked().length === this.items().length);
  }

  /** A row with the item of its key and whether that item is ticked. */
  attach<T extends object>(key: string, row: T): TickedRow<T> {
    const item = this.itemByKey().get(key) ?? null;
    return { ...row, item, isTicked: item !== null && this.ticks().has(item) };
  }

  /** Ticks an item or takes the tick back; the browser keeps the ticks for a reload. */
  toggle(item: string, approved: boolean): void {
    const next = new Set(this.ticks());
    if (approved) next.add(item);
    else next.delete(item);
    this.ticks.set(next);
    writeBrandTicks(this.key(), [...next]);
  }
}
