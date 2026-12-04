<article
  class="glass-card on-glass relative flex h-full flex-col gap-4 p-4 md:flex-row md:gap-6"
>
  <div class="relative h-44 overflow-hidden rounded-card bg-scrim md:h-auto md:min-h-40 md:w-64 md:shrink-0">
    <__prefix__-cover-photo [photo]="photo()" />
  </div>
  <div class="flex flex-1 flex-col gap-2">
    <h3 class="font-heading text-subtitle font-medium">
      @if (openable()) {
        <button
          type="button"
          class="text-left after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary"
          aria-haspopup="dialog"
          (click)="open()"
        >
          {{ heading() }}
        </button>
      } @else {
        {{ heading() }}
      }
    </h3>
    <ng-content />
  </div>
  <div class="relative flex flex-col gap-3 md:w-56 md:border-l md:border-border md:pl-6">
    <ng-content select="[cardAside]" />
  </div>
</article>
