import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from 'primeng/toast';

/** The root: the routed layouts, the one toast outlet (FE-PRIME-04). */
@Component({
  selector: 'ht-root',
  imports: [RouterOutlet, Toast],
  template: `
    <router-outlet />
    <p-toast position="top-right" />
  `,
})
export class App {}
