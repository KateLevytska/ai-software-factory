import { NgOptimizedImage } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Toast } from 'primeng/toast';
import { AppRoute } from '@core/routing/app-route.enum';
import { APP_LINKS } from '@core/routing/app-routes.constants';

/** Console shell: header, page container and the single toast outlet (FE-TW-05, FE-PRIME-04). */
@Component({
  selector: 'fc-root',
  imports: [NgOptimizedImage, RouterOutlet, RouterLink, RouterLinkActive, Toast],
  template: `
    <header class="border-b border-border bg-canvas">
      <div class="mx-auto flex w-full items-center gap-3 px-4 py-3 md:px-10">
        <a class="flex items-center gap-2 font-medium" [routerLink]="home">
          <img ngSrc="logo.svg" width="28" height="28" alt="" />
          <span
            ><span class="text-brand">AI</span>&ngsp;<span class="text-brand-accent"
              >Factory</span
            ></span
          >
        </a>
        <nav
          class="ml-auto flex flex-wrap justify-end gap-x-4 gap-y-1 text-body-sm"
          aria-label="Sections"
        >
          @for (link of links; track link.label) {
            <a
              [routerLink]="link.route"
              routerLinkActive="font-medium text-text"
              [routerLinkActiveOptions]="{ exact: link.exact }"
              class="text-text-secondary"
              >{{ link.label }}</a
            >
          }
        </nav>
      </div>
    </header>
    <main class="mx-auto w-full px-4 py-6 md:px-10">
      <router-outlet />
    </main>
    <p-toast />
  `,
})
export class App {
  protected readonly home = ['/', AppRoute.Home];
  /** Sections of the console (run-3: case 29 "Console", 20 backlog, 28 API docs). */
  protected readonly links = APP_LINKS;
}
