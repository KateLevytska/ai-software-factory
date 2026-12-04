import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** The YourChoice logo (public/brand/logo.svg), linked to the home page. */
@Component({
  selector: 'ht-logo',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/" class="inline-flex items-center" aria-label="YourChoice — на головну">
      <img src="/brand/logo.svg" alt="YourChoice" class="h-8 w-auto" width="176" height="32" />
    </a>
  `,
})
export class Logo {}
