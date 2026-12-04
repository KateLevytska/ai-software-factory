<p-drawer
  [(visible)]="open"
  position="right"
  [modal]="true"
  [dismissible]="true"
  [blockScroll]="true"
  [ariaCloseLabel]="text.closeMenu"
  styleClass="on-canvas w-full drawer:max-w-drawer"
>
  <ng-template #header>
    <__prefix__-brand-logo />
  </ng-template>
  <div class="flex h-full flex-col gap-6">
    @if (user(); as signedIn) {
      <div class="flex flex-col gap-1 border-b border-border pb-4">
        <p class="font-medium">{{ signedIn.firstName }} {{ signedIn.lastName }} ({{ signedIn.roleLabel }})</p>
        <p class="text-body-sm text-text-secondary">{{ signedIn.email }}</p>
      </div>
    }
    <nav class="flex flex-col" [attr.aria-label]="text.mainNav">
      @for (item of navItems(); track item.label) {
        <a
          [routerLink]="item.link"
          routerLinkActive="text-primary"
          [routerLinkActiveOptions]="{ exact: true }"
          ariaCurrentWhenActive="page"
          class="py-3 text-lead font-medium"
          (click)="close()"
          >{{ item.label }}</a
        >
      }
    </nav>
    <div class="mt-auto flex flex-col gap-3">
      @if (user()) {
        <a pButton [routerLink]="links.profile" [outlined]="true" class="w-full" (click)="close()">
          <__prefix__-icon name="user" />
          {{ text.profile }}
        </a>
        <button pButton type="button" class="w-full" (click)="signOut()">
          <__prefix__-icon name="sign-out" />
          {{ text.signOut }}
        </button>
      } @else {
        <a pButton [routerLink]="links.signIn" class="w-full" (click)="close()">{{ text.signIn }}</a>
      }
    </div>
  </div>
</p-drawer>
