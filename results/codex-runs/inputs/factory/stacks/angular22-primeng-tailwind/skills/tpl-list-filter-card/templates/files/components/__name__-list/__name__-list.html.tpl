@if (loading()) {
  <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
    <li class="sr-only" role="status">{{ text.loading }}</li>
    @for (place of skeletons; track place) {
      <li class="h-32 animate-pulse rounded-control bg-background motion-reduce:animate-none" aria-hidden="true"></li>
    }
  </ul>
} @else {
  <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
    @for (item of items(); track item.id) {
      <li>
        <__prefix__-__name__-card [item]="item" (selected)="selected.emit($event)" />
      </li>
    } @empty {
      <li class="text-text-secondary">{{ text.empty }}</li>
    }
  </ul>
}
