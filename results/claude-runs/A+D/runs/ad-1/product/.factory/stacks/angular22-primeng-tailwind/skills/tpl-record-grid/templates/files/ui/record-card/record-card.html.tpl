<article class="glass-card on-glass flex h-full flex-col gap-4 p-5">
  <div class="flex flex-col items-start gap-2">
    <ng-content select="[cardState]" />
    <h3 class="font-heading text-subtitle font-medium">{{ heading() }}</h3>
  </div>
  <div class="flex flex-col gap-2">
    <ng-content />
  </div>
  <div class="mt-auto grid gap-3 border-t border-border pt-4 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
    <ng-content select="[cardActions]" />
  </div>
</article>
