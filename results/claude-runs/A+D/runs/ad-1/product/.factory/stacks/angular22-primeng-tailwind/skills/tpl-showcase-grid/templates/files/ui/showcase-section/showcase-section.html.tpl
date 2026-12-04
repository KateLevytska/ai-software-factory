<section class="flex flex-col gap-6 px-6 py-12 md:px-16 md:py-16" [attr.aria-labelledby]="headingId">
  <div class="flex flex-wrap items-end justify-between gap-4">
    <h2 class="font-heading text-title md:text-display" [id]="headingId">
      {{ heading() }} <span class="text-primary">{{ accent() }}</span>
    </h2>
    <a [routerLink]="allLink()" class="inline-flex items-center gap-2 font-medium text-link hover:underline">
      {{ allLabel() }}
      <__prefix__-icon name="arrow-right" />
    </a>
  </div>

  @switch (status()) {
    @case (loadStatus.Loading) {
      <div class="grid gap-4 md:grid-cols-10" role="status" [attr.aria-label]="texts().loading">
        @for (span of placeholders; track $index) {
          <div class="min-h-72 animate-pulse rounded-card bg-border motion-reduce:animate-none" [class]="span"></div>
        }
      </div>
    }
    @case (loadStatus.Failed) {
      <div class="flex flex-wrap items-center gap-4 rounded-control bg-danger-soft p-4" role="alert">
        <p>{{ texts().failed }}</p>
        <p-button type="button" [outlined]="true" [label]="texts().retry" (onClick)="retry.emit()" />
      </div>
    }
    @case (loadStatus.Empty) {
      <p class="on-canvas rounded-control bg-canvas p-4 text-text-secondary">{{ texts().empty }}</p>
    }
    @default {
      <div class="grid gap-4 md:grid-cols-10">
        <ng-content />
      </div>
    }
  }
</section>
