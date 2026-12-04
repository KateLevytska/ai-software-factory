import { Service, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError, map, merge } from 'rxjs';
import { describeRequestFailure } from '@core/errors/describe-request-failure.util';
import { toAppError } from '@core/errors/to-app-error';
import { Photo, Upload } from '@shared/api/generated/api-models';
import { PhotoDraft, PhotoDraftStatus } from '@shared/models/photo-draft.model';
import { UploadService } from '@shared/services/upload-service/upload-service';
import { PhotoMove } from '@shared/ui/photo-list-editor/photo-list-editor';
import { PHOTO_FAILURES } from '../../models/admin-hotel.constants';

let nextDraft = 0;

const toReadyDraft = (photo: Photo): PhotoDraft => ({
  id: `photo-${nextDraft++}`,
  url: photo.url,
  key: photo.key,
  status: PhotoDraftStatus.Ready,
  error: null,
});

/**
 * The photos of one form before its save (BKG-RES-003): the record's photos, the new ones sent to
 * the staging upload as they are chosen (the form subscribes), moved and removed in the form. The
 * save names the ready ones in their order; a refused file stays with its error until it is removed.
 * Provided by the form that owns it.
 */
@Service()
export class PhotoDraftsService {
  private readonly uploads = inject(UploadService);
  private readonly drafts = signal<readonly PhotoDraft[]>([]);
  private readonly touched = signal(false);

  readonly photos = this.drafts.asReadonly();
  /** A photo is still being sent: the save waits for it. */
  readonly busy = computed(() =>
    this.drafts().some(draft => draft.status === PhotoDraftStatus.Uploading)
  );
  /** The keys the save names, in their order. */
  readonly keys = computed(() =>
    this.drafts().flatMap(draft =>
      draft.status === PhotoDraftStatus.Ready && draft.key ? [draft.key] : []
    )
  );
  readonly changed = this.touched.asReadonly();

  /** The record's own photos: nothing changed yet. */
  reset(photos: readonly Photo[]): void {
    this.drafts.set(photos.map(toReadyDraft));
    this.touched.set(false);
  }

  /** Each file joins the end at once; the answer completes when every one is sent or refused. */
  add(files: readonly File[]): Observable<void> {
    this.touched.set(true);
    return merge(...files.map(file => this.send(file)));
  }

  move({ index, offset }: PhotoMove): void {
    const target = index + offset;
    const drafts = [...this.drafts()];
    if (target < 0 || target >= drafts.length) return;
    [drafts[index], drafts[target]] = [drafts[target], drafts[index]];
    this.drafts.set(drafts);
    this.touched.set(true);
  }

  remove(index: number): void {
    this.drafts.update(drafts => drafts.filter((_, at) => at !== index));
    this.touched.set(true);
  }

  private send(file: File): Observable<void> {
    const draft: PhotoDraft = {
      id: `photo-${nextDraft++}`,
      url: null,
      key: null,
      status: PhotoDraftStatus.Uploading,
      error: null,
    };
    this.drafts.update(drafts => [...drafts, draft]);
    return this.uploads.upload(file).pipe(
      map(upload => this.markReady(draft.id, upload)),
      catchError((error: unknown) => {
        this.markFailed(draft.id, error);
        return EMPTY;
      })
    );
  }

  private markReady(id: string, upload: Upload): void {
    this.replace(id, { key: upload.key, url: upload.url, status: PhotoDraftStatus.Ready });
  }

  private markFailed(id: string, error: unknown): void {
    this.replace(id, {
      status: PhotoDraftStatus.Failed,
      error: describeRequestFailure(toAppError(error), PHOTO_FAILURES),
    });
  }

  private replace(id: string, change: Partial<PhotoDraft>): void {
    this.drafts.update(drafts =>
      drafts.map(draft => (draft.id === id ? { ...draft, ...change } : draft))
    );
  }
}
