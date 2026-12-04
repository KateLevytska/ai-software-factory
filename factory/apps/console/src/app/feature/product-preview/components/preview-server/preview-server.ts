import { Component, input, output } from '@angular/core';
import { Button } from 'primeng/button';
import { PreviewAction } from '@contracts';
import { PRODUCT_PREVIEW_TEXT } from '../../models/product-preview.constants';
import type { PreviewServerViewModel } from '../../models/product-preview.model';

/** One dev server of the product: its state, address, log and start, restart and stop. */
@Component({
  selector: 'fc-preview-server',
  imports: [Button],
  templateUrl: './preview-server.html',
})
export class PreviewServer {
  readonly server = input.required<PreviewServerViewModel>();
  readonly busy = input(false);
  readonly commanded = output<PreviewAction>();

  protected readonly text = PRODUCT_PREVIEW_TEXT;
  protected readonly action = PreviewAction;
}
