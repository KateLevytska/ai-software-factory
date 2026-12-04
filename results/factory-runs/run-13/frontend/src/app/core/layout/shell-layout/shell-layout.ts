import { Component, computed, effect, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { SessionService } from '@core/auth/session-service/session-service';
import { RequestState } from '@core/errors/request-state';
import { ProfileService } from '@shared/services/profile-service/profile-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { Page } from '@shared/ui/page/page';
import { AppHeader } from '../app-header/app-header';
import { buildHeaderUser } from '../build-header-user.util';
import { LAYOUT_LINKS } from '../layout.config';
import { LAYOUT_TEXT } from '../layout.constants';
import { HeaderUser } from '../models/header-user.model';

/**
 * The shell layout (FE-UI-04): the parent route of the product's screens — the design system's page
 * frame (`ht-page`: the header, the page under it, the footer). Full-screen patterns (auth-split)
 * are routes beside it, in the frame's `bare` variant. It gives the header the signed-in person
 * (`GET /me`, the session's own user until it answers) and signs them out through the API (UC-5).
 */
@Component({
  selector: 'ht-shell-layout',
  imports: [RouterOutlet, Page, AppHeader],
  templateUrl: './shell-layout.html',
  host: { class: 'contents' },
})
export class ShellLayout {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly profiles = inject(ProfileService);
  private readonly profile = this.profiles.createProfileResource(this.session.isSignedIn);
  private readonly signOutRequest = new RequestState();
  /** What GET /me answered; none before it has or when it failed. */
  private readonly read = computed(() => (this.profile.hasValue() ? this.profile.value() : null));

  /**
   * The signed-in person; null for a visitor. `GET /me` once it has answered, the session's user
   * before that and when it fails: reading `value()` of a failed resource throws, so it is read
   * only when it has one (FE-ERR-02), and the header never breaks for a failed profile read. What a
   * write of the profile answered comes first, so a new name shows at once (UC-12), but only while
   * it is the signed-in person's own answer (BKG-AUTH-001).
   */
  protected readonly user = computed<HeaderUser | null>(() => {
    const saved = this.profiles.saved();
    const own = saved !== null && saved.id === this.session.user()?.id ? saved : null;
    const person = own ?? this.read() ?? this.session.user();
    return person ? buildHeaderUser(person) : null;
  });

  constructor() {
    this.profiles.dropSavedOnChange(this.session.isSignedIn, this.read);
    // The session is gone whatever the API answered (SessionService.signOut); the failure is told, the person still leaves.
    effect(() => {
      const message = this.signOutRequest.message();
      if (message === null) return;
      this.toast.showError(message);
      this.openHomePage();
    });
  }

  protected signOut(): void {
    this.signOutRequest.run(this.session.signOut(), {
      texts: { fallback: LAYOUT_TEXT.signOutFailed },
      done: () => this.openHomePage(),
    });
  }

  private openHomePage(): void {
    void this.router.navigate(LAYOUT_LINKS.home);
  }
}
