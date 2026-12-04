import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from 'primeng/toast';

/** Layout shell: page container and the single toast outlet (FE-TW-05, FE-PRIME-04). */
@Component({
  selector: 'acme-root',
  imports: [RouterOutlet, Toast],
  template: `
    <main class="mx-auto w-full px-4 py-6 md:px-10">
      <router-outlet />
    </main>
    <p-toast />
  `,
})
export class App {}
