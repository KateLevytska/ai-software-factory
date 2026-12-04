import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { AppRoute } from '@core/routing/app-route.enum';
import { PROFILE_TEXT } from '../../models/profile.constants';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/** The password and the e-mail rows of the profile, with the confirmation while it is pending. */
@Component({
  selector: 'ht-account-actions',
  imports: [RouterLink, ButtonDirective],
  template: `
    <div class="flex flex-wrap items-center gap-3 border-t border-border pt-4">
      <span class="font-medium">{{ text.password }}</span>
      <button pButton type="button" [outlined]="true" (click)="passwordRequested.emit()">
        {{ text.change }}
      </button>
      <span class="font-medium">{{ text.email }}</span>
      <button pButton type="button" [outlined]="true" (click)="emailRequested.emit()">
        {{ text.change }}
      </button>
      @if (!emailConfirmed()) {
        <a pButton [text]="true" [routerLink]="confirmLink">{{ text.confirmEmail }}</a>
      }
    </div>
  `,
})
export class AccountActions {
  readonly emailConfirmed = input(true);
  readonly passwordRequested = output<void>();
  readonly emailRequested = output<void>();

  protected readonly text = PROFILE_TEXT;
  protected readonly confirmLink = buildRouteCommands(AppRoute.ConfirmEmail);
}
