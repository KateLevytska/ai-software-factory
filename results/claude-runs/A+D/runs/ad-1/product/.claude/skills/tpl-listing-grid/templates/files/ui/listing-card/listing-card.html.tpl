<article class="glass-card on-glass relative flex h-full flex-col gap-3 p-2 md:flex-row">
  <div class="relative h-48 overflow-hidden rounded-card bg-scrim md:h-auto md:min-h-52 md:w-2/5 md:shrink-0">
    <__prefix__-cover-photo [photo]="photo()" />
  </div>
  <div class="flex flex-1 flex-col gap-2 p-2">
    <h3 class="font-heading text-subtitle font-semibold">
      <a
        [routerLink]="link()"
        [queryParams]="linkQuery()"
        class="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary"
        >{{ heading() }}</a
      >
    </h3>
    <ng-content />
    <div class="relative mt-auto flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
      <ng-content select="[cardFooter]" />
    </div>
  </div>
</article>
