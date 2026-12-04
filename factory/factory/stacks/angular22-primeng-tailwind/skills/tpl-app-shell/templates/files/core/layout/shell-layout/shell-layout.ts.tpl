import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppFooter } from '../app-footer/app-footer';
import { AppHeader } from '../app-header/app-header';
import { HeaderUser } from '../models/header-user.model';

/**
 * The shell layout (FE-UI-04): the parent route of the product's screens — the header, the page under
 * it and the footer. Full-screen patterns (auth-split) are routes beside it.
 */
@Component({
  selector: '__prefix__-shell-layout',
  imports: [RouterOutlet, AppHeader, AppFooter],
  templateUrl: './shell-layout.html',
  host: { class: 'flex min-h-screen flex-col' },
})
export class ShellLayout {
  /** The signed-in user: a guest until the session exists; the sign-in task binds it here. */
  protected readonly user = signal<HeaderUser | null>(null);

  protected signOut(): void {
    this.user.set(null);
  }
}
