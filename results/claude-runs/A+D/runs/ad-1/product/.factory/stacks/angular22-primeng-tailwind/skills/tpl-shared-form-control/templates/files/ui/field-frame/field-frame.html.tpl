<div class="flex flex-col gap-1">
  <div class="flex items-center justify-between gap-2">
    <label [class]="labelClass()" [for]="ids().input">{{ label() }}</label>
    <ng-content select="[fieldAside]" />
  </div>
  <ng-content />
  @if (hint(); as hint) {
    <p class="text-body-sm" [id]="ids().hint">{{ hint }}</p>
  }
  <div class="text-body-sm text-danger" aria-live="polite" [id]="ids().error">
    @for (message of messages(); track message) {
      <p>{{ message }}</p>
    }
  </div>
</div>
