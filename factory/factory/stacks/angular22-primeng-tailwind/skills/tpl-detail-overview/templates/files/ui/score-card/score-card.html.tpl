@if (score(); as value) {
  <div class="flex items-center gap-4 border-b border-border pb-4">
    <span class="flex items-center gap-2 rounded-card bg-primary px-3 py-2 font-heading text-title font-semibold text-text-inverse">
      {{ value | number: '1.1-1' }}
      <__prefix__-icon name="star-fill" />
      <span class="sr-only">{{ texts().outOf }}</span>
    </span>
    <p class="font-heading text-subtitle font-medium">{{ verdict() }}</p>
  </div>
}
@if (mapUrl(); as url) {
  <iframe [src]="url" [title]="texts().mapLabel" loading="lazy" class="min-h-48 w-full flex-1 rounded-card border-0"></iframe>
}
<ng-content select="[cardFooter]" />
