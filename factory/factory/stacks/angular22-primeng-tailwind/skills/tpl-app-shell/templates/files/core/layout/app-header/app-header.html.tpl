<header
  class="fixed inset-x-0 top-0 z-30 border-b border-border transition-colors motion-reduce:transition-none"
  [class]="surface()"
>
  <div class="flex h-18 items-center justify-between gap-6 px-6 md:px-16">
    <__prefix__-brand-logo />
    <nav class="hidden gap-6 nav:flex" [attr.aria-label]="text.mainNav">
      @for (item of navItems(); track item.label) {
        <a
          [routerLink]="item.link"
          routerLinkActive="border-primary text-primary"
          [routerLinkActiveOptions]="{ exact: true }"
          ariaCurrentWhenActive="page"
          class="border-b-2 border-transparent py-2 font-medium hover:text-primary"
          >{{ item.label }}</a
        >
      }
    </nav>
    <div class="flex items-center gap-2">
      <ng-content select="[headerActions]" />
      <div class="hidden nav:flex nav:items-center">
        @if (user(); as signedIn) {
          <__prefix__-user-menu [user]="signedIn" (signedOut)="signedOut.emit()" />
        } @else {
          <a pButton [routerLink]="links.signIn" [outlined]="true">{{ text.signIn }}</a>
        }
      </div>
      <button
        type="button"
        class="flex size-control cursor-pointer items-center justify-center rounded-control hover:bg-background focus-visible:outline-2 nav:hidden"
        [attr.aria-label]="text.openMenu"
        [attr.aria-expanded]="menuOpen()"
        (click)="openMenu()"
      >
        <__prefix__-icon name="bars" />
      </button>
    </div>
  </div>
</header>
<__prefix__-mobile-menu
  [(open)]="menuOpen"
  [navItems]="navItems()"
  [user]="user()"
  (signedOut)="signedOut.emit()"
/>
