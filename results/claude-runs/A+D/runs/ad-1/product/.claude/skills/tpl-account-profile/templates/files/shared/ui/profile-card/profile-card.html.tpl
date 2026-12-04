<section
  class="glass-card on-glass flex flex-col gap-8 p-6 md:flex-row md:p-10"
>
  <div class="flex flex-col items-center gap-3 md:w-64 md:shrink-0 md:border-r md:border-border md:pr-10">
    @if (photoSrc(); as src) {
      <img
        [ngSrc]="src"
        [width]="photoConfig.shownSize"
        [height]="photoConfig.shownSize"
        alt=""
        class="size-48 rounded-card object-cover"
        (error)="hidePhoto()"
      />
    } @else {
      <span
        class="flex size-48 items-center justify-center rounded-card bg-primary font-heading text-display text-text-inverse"
        aria-hidden="true"
        >{{ initials() }}</span
      >
    }
    <label
      for="profile-photo"
      class="on-canvas cursor-pointer rounded-control border border-text bg-canvas px-6 py-2 font-medium hover:bg-background focus-within:outline-2"
      >{{ texts().changePhoto }}
      <input id="profile-photo" type="file" class="sr-only" [accept]="photoConfig.accept" (change)="choose($event)" />
    </label>
    <p class="text-body-sm text-text-secondary">{{ texts().photoHint }}</p>
    <p class="text-body-sm text-danger" aria-live="polite">{{ problemText() }}</p>
  </div>
  <div class="flex flex-1 flex-col gap-6">
    <div class="flex flex-col items-center gap-2 border-b border-border pb-6 text-center md:items-start md:text-left">
      <h2 class="font-heading text-title font-medium">{{ firstName() }} {{ lastName() }} ({{ roleLabel() }})</h2>
      <p class="flex flex-wrap items-center justify-center gap-3 text-text-secondary md:justify-start">
        {{ email() }}
        <span
          class="inline-flex items-center gap-1 rounded-badge px-3 py-1 text-body-sm font-medium"
          [class.bg-success-soft]="emailConfirmed()"
          [class.text-success]="emailConfirmed()"
          [class.bg-warning-soft]="!emailConfirmed()"
          [class.text-text]="!emailConfirmed()"
        >
          <__prefix__-icon name="check" [class.hidden]="!emailConfirmed()" />
          {{ emailConfirmed() ? texts().emailConfirmed : texts().emailPending }}
        </span>
      </p>
    </div>
    <ng-content />
  </div>
</section>
