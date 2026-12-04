import {
  DestroyRef,
  LOCALE_ID,
  type WritableSignal,
  computed,
  inject,
  linkedSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { environment } from '@env/environment';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { describeRequestFailure } from '@core/errors/describe-request-failure.util';
import { toAppError } from '@core/errors/to-app-error';
import type { Photo } from '@shared/api/generated/api-models';
import { PHOTO_TEXT } from '@shared/models/photo-text.constants';
import type { PhotoQueueEntry } from '@shared/models/photo-queue-entry.model';
import type { PhotoQueueItem } from '@shared/models/photo-queue-item.model';
import { formatFileSize } from '@shared/utils/format-file-size.util';
import { formatPhotoFormats } from '@shared/utils/format-photo-formats.util';
import { moveListEntry } from '@shared/utils/move-list-entry.util';
import { PhotoUploadService } from '../photo-upload-service/photo-upload-service';

const HTTP_TOO_LARGE = 413;
const HTTP_UNPROCESSABLE = 422;

/**
 * The photos of a record's form (DEF-FORM-03): those it has, those just chosen — each joins the end
 * in the order chosen, with its own progress and its own error (another type, too large, failed),
 * and one that does not fit never stops the others — their order and their removal. Nothing is sent to the record until its one
 * «Зберегти», which names `photoIds`. Created in the form's page, which owns its life: an upload ends
 * with it (FE-STATE-03).
 */
export class PhotoQueueState {
  private readonly destroyRef = inject(DestroyRef);
  private readonly uploads = inject(PhotoUploadService);
  private readonly locale = inject(LOCALE_ID);
  /** The photos in the queue: the record's own until the person changes them; a new `source` starts them over. */
  private readonly entries: WritableSignal<readonly PhotoQueueEntry[]>;
  /** The photos the record has: what «nothing changed» is measured from. */
  private readonly savedIds: WritableSignal<readonly string[]>;
  private readonly running = new Map<string, Subscription>();
  private readonly previews: string[] = [];
  private nextId = 0;

  /** What `ht-photos-queue` draws, in order; the first is the cover. */
  readonly items = computed<readonly PhotoQueueItem[]>(() => this.entries());
  /** The stored photos in order, the ones the record's save names. */
  readonly photoIds = computed(() =>
    this.entries().flatMap(entry => (entry.photo === null ? [] : [entry.photo.id]))
  );
  /** A photo is still on its way: the save waits for it. */
  readonly uploading = computed(() => this.entries().some(entry => entry.progress !== null));
  /** The photos differ from those the record had, or one is still on its way. */
  readonly dirty = computed(
    () =>
      this.uploading() ||
      this.photoIds().length !== this.savedIds().length ||
      this.photoIds().some((id, index) => id !== this.savedIds()[index])
  );

  /** `source` gives the record's own photos in order (none for a new record); the queue starts from them and again whenever they change. */
  constructor(source: () => readonly Photo[]) {
    this.entries = linkedSignal(() => source().map((photo, index) => toSavedEntry(photo, index)));
    this.savedIds = linkedSignal(() => source().map(photo => photo.id));
    this.destroyRef.onDestroy(() => this.previews.forEach(url => URL.revokeObjectURL(url)));
  }

  /** The record is saved: what it holds now is what «nothing changed» means. */
  markSaved(): void {
    this.savedIds.set(this.photoIds());
  }

  /** Adds the files to the end in the order chosen; each goes its own way. */
  add(files: readonly File[]): void {
    for (const file of files) this.addOne(file);
  }

  moveUp(id: string): void {
    this.entries.update(entries => moveListEntry(entries, id, -1));
  }

  moveDown(id: string): void {
    this.entries.update(entries => moveListEntry(entries, id, 1));
  }

  remove(id: string): void {
    this.running.get(id)?.unsubscribe();
    this.running.delete(id);
    this.entries.update(entries => entries.filter(entry => entry.id !== id));
  }

  private addOne(file: File): void {
    const id = `new-${this.nextId++}`;
    const previewUrl = URL.createObjectURL(file);
    this.previews.push(previewUrl);
    // The type is judged by the content, by the upload (a 422 says another type): the file's name and
    // the type the file dialog guessed from it decide nothing, so a photo called `lobby.dat` is added.
    this.entries.update(entries => [
      ...entries,
      {
        id,
        name: file.name,
        sizeBytes: file.size,
        previewUrl,
        photo: null,
        progress: 0,
        error: null,
      },
    ]);
    this.running.set(
      id,
      this.uploads
        .upload(file)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: event =>
            this.change(id, { progress: event.photo ? null : event.progress, photo: event.photo }),
          error: (error: unknown) =>
            this.change(id, { progress: null, error: this.explain(error) }),
        })
    );
  }

  private change(id: string, change: Partial<PhotoQueueEntry>): void {
    this.entries.update(entries =>
      entries.map(entry => (entry.id === id ? { ...entry, ...change } : entry))
    );
  }

  private listFormats(): string {
    return formatPhotoFormats(PRODUCT_CONFIG.photos.formats, this.locale);
  }

  /** The app's own words for why a photo was refused: too large, another type, or no more than that it failed. */
  private explain(error: unknown): string {
    const limit = formatFileSize(PRODUCT_CONFIG.photos.maxUploadBytes, this.locale);
    return describeRequestFailure(toAppError(error), {
      byStatus: {
        [HTTP_TOO_LARGE]: PHOTO_TEXT.tooLarge(limit),
        [HTTP_UNPROCESSABLE]: PHOTO_TEXT.wrongType(this.listFormats()),
      },
      fallback: PHOTO_TEXT.uploadFailed,
    });
  }
}

/** A photo the record already has, as a row of the queue: no size is known, its thumbnail is the small width. */
function toSavedEntry(photo: Photo, index: number): PhotoQueueEntry {
  return {
    id: photo.id,
    name: PHOTO_TEXT.saved(index + 1),
    sizeBytes: null,
    previewUrl: `${environment.apiBaseUrl}${photo.small}`,
    progress: null,
    error: null,
    photo,
  };
}
