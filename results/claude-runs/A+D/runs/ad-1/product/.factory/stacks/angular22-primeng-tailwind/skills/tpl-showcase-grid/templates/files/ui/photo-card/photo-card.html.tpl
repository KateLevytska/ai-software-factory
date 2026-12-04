<a
  [routerLink]="link()"
  class="group relative isolate flex h-full min-h-72 flex-col justify-end rounded-card bg-scrim p-6 focus-visible:outline-2"
>
  @if (photoSrc(); as src) {
    <img
      [ngSrc]="src"
      fill
      alt=""
      class="-z-20 object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none"
      (error)="hidePhoto()"
    />
  }
  <!-- Overlay: the facts sit on the dark bottom of the photo (FE-UI-03). -->
  <div class="absolute inset-0 -z-10 bg-linear-to-t from-scrim/90 via-scrim/50 to-transparent"></div>

  <div class="absolute top-4 left-4">
    <ng-content select="[cardBadge]" />
  </div>

  <div class="flex items-end justify-between gap-4">
    <div class="flex min-w-0 flex-col gap-2">
      <h3 class="font-heading text-subtitle font-medium">{{ heading() }}</h3>
      <ng-content />
    </div>
    <span
      class="flex size-11 shrink-0 items-center justify-center rounded-badge border border-text/40 bg-text/10 transition group-hover:bg-text/20 motion-reduce:transition-none"
      aria-hidden="true"
    >
      <__prefix__-icon name="arrow-right" />
    </span>
  </div>
</a>
