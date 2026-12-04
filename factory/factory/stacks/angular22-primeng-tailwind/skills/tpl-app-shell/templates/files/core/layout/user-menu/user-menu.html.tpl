<button
  #trigger
  type="button"
  class="flex size-control cursor-pointer items-center justify-center rounded-badge hover:bg-background focus-visible:outline-2"
  aria-haspopup="true"
  [attr.aria-label]="text.userMenu"
  [attr.aria-expanded]="open()"
  [attr.aria-controls]="panelId"
  (click)="toggle()"
>
  <__prefix__-icon name="user" />
</button>
@if (open()) {
  <div class="absolute top-full right-0 z-40 pt-2" [id]="panelId">
    <div class="on-canvas flex w-72 flex-col gap-3 rounded-card border border-border bg-canvas p-4 shadow-lg">
      <div class="flex flex-col gap-1">
        <p class="font-medium">{{ user().firstName }} {{ user().lastName }} ({{ user().roleLabel }})</p>
        <p class="text-body-sm text-text-secondary">{{ user().email }}</p>
      </div>
      <hr class="border-border" />
      <a [routerLink]="profileLink" class="flex items-center gap-3 py-1 hover:text-primary" (click)="hide()">
        <__prefix__-icon name="user" />
        {{ text.profile }}
      </a>
      <button type="button" class="flex items-center gap-3 py-1 text-left hover:text-primary" (click)="signOut()">
        <__prefix__-icon name="sign-out" />
        {{ text.signOut }}
      </button>
    </div>
  </div>
}
