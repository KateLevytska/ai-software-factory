import { NgOptimizedImage } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { FormView } from '@shared/models/form-view.enum';
import type { LeaveQuestion } from '@shared/services/leave-question/leave-question';
import { Button } from '../button/button';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import { EmptyState } from '../empty-state/empty-state';
import { ErrorState } from '../error-state/error-state';
import { LinkButton } from '../link-button/link-button';
import { PageHead } from '../page-head/page-head';
import { PhotoBackdrop } from '../photo-backdrop/photo-backdrop';
import { Preloader } from '../preloader/preloader';

/**
 * The frame of a record's form page (UC-19, UC-20): the brand's profile photo under the page's
 * overlay (it goes when its file does not load, FE-PERF-05), the preloader while the record is read,
 * its «not found» state with the way back to the list, and its failed-read state with «Повторити».
 * The page's own form is the content, which the page puts in only while `view` is the form.
 */
@Component({
  selector: 'ht-form-page',
  imports: [
    Button,
    ConfirmDialog,
    EmptyState,
    ErrorState,
    LinkButton,
    NgOptimizedImage,
    PageHead,
    PhotoBackdrop,
    Preloader,
  ],
  templateUrl: './form-page.html',
  host: { class: 'contents' },
})
export class FormPage {
  readonly view = input.required<FormView>();
  readonly notFoundTitle = input.required<string>();
  readonly notFoundHint = input.required<string>();
  readonly loadFailedTitle = input.required<string>();
  /** Where «До списку» leads: the router commands of the list. */
  readonly listLink = input.required<readonly string[]>();
  /** The page's `h1` and the line under it that says which record it is. */
  readonly title = input.required<string>();
  readonly lead = input.required<string>();
  /** The question before the form is left with unsaved changes, and what it says of this record. */
  readonly leave = input.required<LeaveQuestion>();
  readonly leaveQuestion = input.required<string>();
  readonly retry = output();

  protected readonly text = COMMON_TEXT;
  protected readonly views = FormView;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly dangerDialog = ConfirmDialogVariant.Danger;
  protected readonly backdropPhoto = signal<string | null>(BRAND_CONFIG.profilePhotoSrc);

  protected hideBackdropPhoto(): void {
    this.backdropPhoto.set(null);
  }
}
