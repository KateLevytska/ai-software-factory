import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { Button } from '@shared/ui/button/button';
import { ConfirmDialog } from '@shared/ui/confirm-dialog/confirm-dialog';
import { CONFIRM_DIALOG_TEXT } from '@shared/ui/confirm-dialog/confirm-dialog.constants';
import { Dialog } from '@shared/ui/dialog/dialog';
import { Toast } from '@shared/ui/toast/toast';
import {
  CONFIRM_DIALOG_SAMPLES,
  DIALOG_SAMPLES,
  DIALOG_SAMPLE_TEXT,
  TOAST_SAMPLES,
} from '../../models/dialog-samples.constants';
import { ToastSampleKey } from '../../models/toast-sample-key.enum';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the dialogs and toasts: `ht-dialog` in both variants, `ht-confirm-dialog` in both
 * variants and `ht-toast` in both kinds, each drawn where it is, with the template's sample words.
 */
@Component({
  selector: 'ht-dialogs-gallery',
  imports: [Button, ConfirmDialog, Dialog, GalleryCell, GallerySection, Toast],
  templateUrl: './dialogs-gallery.html',
  host: { class: 'contents' },
})
export class DialogsGallery {
  protected readonly text = DIALOG_SAMPLE_TEXT;
  protected readonly cancelText = CONFIRM_DIALOG_TEXT.cancel;
  protected readonly dialogs = DIALOG_SAMPLES;
  protected readonly confirmations = CONFIRM_DIALOG_SAMPLES;
  protected readonly toastSamples = TOAST_SAMPLES;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly primary = ButtonVariant.Primary;
  /** The samples stay open: they are drawn, not used. */
  protected readonly open = signal(true);

  private readonly toasts = inject(ToastService);

  /** The toasts are shown once their lists are drawn: a list only shows what is sent after it. */
  private readonly showToasts = afterNextRender(() => {
    this.toasts.showSuccess(DIALOG_SAMPLE_TEXT.toastDoneTitle, {
      detail: DIALOG_SAMPLE_TEXT.toastDoneDetail,
      key: ToastSampleKey.Done,
      sticky: true,
    });
    this.toasts.showError(DIALOG_SAMPLE_TEXT.toastErrorTitle, {
      detail: DIALOG_SAMPLE_TEXT.toastErrorDetail,
      key: ToastSampleKey.Error,
      sticky: true,
    });
  });

  private readonly clearToasts = inject(DestroyRef).onDestroy(() => {
    this.toasts.clear(ToastSampleKey.Done);
    this.toasts.clear(ToastSampleKey.Error);
  });
}
