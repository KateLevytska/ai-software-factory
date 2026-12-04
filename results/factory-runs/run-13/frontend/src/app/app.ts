import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from '@shared/ui/toast/toast';

/**
 * The root: only the router outlet and the single toast (FE-PRIME-04, FE-UI-04). The shell layout
 * (header, page container, footer) is the parent route of the product's screens, so the pages
 * outside it (sign-in, registration) are not covered by it.
 */
@Component({
  selector: 'ht-root',
  imports: [RouterOutlet, Toast],
  template: `
    <router-outlet />
    <ht-toast />
  `,
})
export class App {}
