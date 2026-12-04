import { describe, it, expect, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject } from 'rxjs';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import type { Photo } from '@shared/api/generated/api-models';
import type { PhotoUploadEvent } from '../../models/photo-upload-event.model';
import { PhotoQueueState } from './photo-queue-state';
import { PhotoUploadService } from '../photo-upload-service/photo-upload-service';

const buildPhoto = (id: string): Photo => ({
  id,
  small: `/p/${id}/s`,
  medium: `/p/${id}/m`,
  large: `/p/${id}/l`,
});
const buildJpeg = (name: string) => new File(['x'], name, { type: 'image/jpeg' });

describe('PhotoQueueState', () => {
  let uploads: Record<string, Subject<PhotoUploadEvent>>;
  let stored: ReturnType<typeof signal<Photo[]>>;
  let state: PhotoQueueState;

  beforeEach(() => {
    uploads = {};
    stored = signal<Photo[]>([]);
    Object.assign(URL, {
      createObjectURL: (file: File) => `blob:${file.name}`,
      revokeObjectURL: () => undefined,
    });
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PhotoUploadService,
          useValue: {
            upload: (file: File) => (uploads[file.name] = new Subject<PhotoUploadEvent>()),
          },
        },
      ],
    });
    state = TestBed.runInInjectionContext(() => new PhotoQueueState(stored));
  });

  it('F-34 AC-2: several photos join the end in the order chosen, each with its own progress, and the stored ones are named in that order', () => {
    stored.set([buildPhoto('a')]);
    state.add([buildJpeg('one.jpg'), buildJpeg('two.jpg')]);

    expect(state.items().map(item => item.name)).toEqual(['Фото 1', 'one.jpg', 'two.jpg']);
    expect(state.uploading()).toBe(true);
    uploads['two.jpg'].next({ progress: 100, photo: buildPhoto('c') });
    uploads['one.jpg'].next({ progress: 40, photo: null });
    expect(state.items()[1].progress).toBe(40);
    uploads['one.jpg'].next({ progress: 100, photo: buildPhoto('b') });

    expect(state.uploading()).toBe(false);
    expect(state.photoIds()).toEqual(['a', 'b', 'c']);
  });

  it('F-34 AC-2: a photo the upload refuses as another type shows its own error and the others are added', () => {
    state.add([new File(['x'], 'doc.pdf', { type: 'application/pdf' }), buildJpeg('ok.jpg')]);
    uploads['doc.pdf'].error(new HttpErrorResponse({ status: 422 }));
    uploads['ok.jpg'].next({ progress: 100, photo: buildPhoto('ok') });

    const [pdf, ok] = state.items();
    expect(pdf.error).toContain('JPG');
    expect(pdf.progress).toBeNull();
    expect(ok.error).toBeNull();
    expect(state.photoIds()).toEqual(['ok']);
  });

  it('F-34 AC-2: every chosen file goes to the upload, whatever its name or type, because the content decides', () => {
    state.add([new File(['x'], 'lobby.dat'), new File(['x'], 'lobby.jfif', { type: '' })]);

    expect(Object.keys(uploads)).toEqual(['lobby.dat', 'lobby.jfif']);
    expect(state.items().map(item => item.progress)).toEqual([0, 0]);
    expect(state.items().map(item => item.error)).toEqual([null, null]);
  });

  it('F-34 AC-2: a photo whose upload failed for another reason says only that it failed, and the others are added', () => {
    state.add([buildJpeg('bad.jpg'), buildJpeg('fine.jpg')]);
    uploads['bad.jpg'].error(new HttpErrorResponse({ status: 500 }));
    uploads['fine.jpg'].next({ progress: 100, photo: buildPhoto('f') });

    expect(state.items()[0].error).toContain('Не вдалося завантажити фото');
    expect(state.photoIds()).toEqual(['f']);
  });

  it('F-34 AC-2: a photo the server refuses as too large says so with the limit, and the other one is stored', () => {
    state.add([buildJpeg('big.jpg'), buildJpeg('fine.jpg')]);
    uploads['big.jpg'].error(new HttpErrorResponse({ status: 413 }));
    uploads['fine.jpg'].next({ progress: 100, photo: buildPhoto('f') });

    const [big, fine] = state.items();
    expect(big.error).toContain('2 МБ');
    expect(PRODUCT_CONFIG.photos.maxUploadBytes).toBe(2 * 1024 * 1024);
    expect(fine.error).toBeNull();
    expect(state.photoIds()).toEqual(['f']);
  });

  it('F-34 AC-2: moves a photo up and down, removes one (stopping its upload), and the first is the cover', () => {
    stored.set([buildPhoto('a'), buildPhoto('b'), buildPhoto('c')]);
    state.moveUp('c');
    state.moveDown('a');
    expect(state.photoIds()).toEqual(['c', 'a', 'b']);

    state.add([buildJpeg('x.jpg')]);
    state.remove('new-0');
    expect(uploads['x.jpg'].observed).toBe(false);
    state.remove('b');
    expect(state.photoIds()).toEqual(['c', 'a']);
  });

  it('F-34 AC-5: is dirty after a change or while a photo is on its way, and clean again once saved', () => {
    stored.set([buildPhoto('a'), buildPhoto('b')]);
    expect(state.dirty()).toBe(false);

    state.moveDown('a');
    expect(state.dirty()).toBe(true);
    state.moveUp('a');
    expect(state.dirty()).toBe(false);

    state.remove('b');
    expect(state.dirty()).toBe(true);
    state.markSaved();
    expect(state.dirty()).toBe(false);
  });

  it('F-34 AC-1: starts again from the record’s photos when they change, and keeps the person’s changes until then', () => {
    stored.set([buildPhoto('a'), buildPhoto('b')]);
    state.moveDown('a');
    expect(state.photoIds()).toEqual(['b', 'a']);

    stored.set([buildPhoto('c')]);
    expect(state.photoIds()).toEqual(['c']);
    expect(state.dirty()).toBe(false);
  });
});
