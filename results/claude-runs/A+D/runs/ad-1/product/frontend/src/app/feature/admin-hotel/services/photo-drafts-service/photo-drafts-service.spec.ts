import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { Subject } from 'rxjs';
import { Upload } from '@shared/api/generated/api-models';
import { PhotoDraftStatus } from '@shared/models/photo-draft.model';
import { UploadService } from '@shared/services/upload-service/upload-service';
import { PHOTO_FAILURES } from '../../models/admin-hotel.constants';
import { PhotoDraftsService } from './photo-drafts-service';

describe('PhotoDraftsService', () => {
  let drafts: PhotoDraftsService;
  let answers: Subject<Upload>[];

  beforeEach(() => {
    answers = [];
    TestBed.configureTestingModule({
      providers: [
        PhotoDraftsService,
        {
          provide: UploadService,
          useValue: {
            upload: () => {
              const answer = new Subject<Upload>();
              answers.push(answer);
              return answer;
            },
          },
        },
      ],
    });
    drafts = TestBed.inject(PhotoDraftsService);
    drafts.reset([{ key: 'a.webp', url: '/files/a.webp' }]);
  });

  const buildPhoto = (name: string) => new File([name], name, { type: 'image/jpeg' });

  it('F-09 AC-4: sends several files at once; a refused one keeps its error, the others join @BKG-RES-003', () => {
    expect(drafts.changed()).toBe(false);
    drafts.add([buildPhoto('b.jpg'), buildPhoto('c.jpg')]).subscribe();
    expect(drafts.busy()).toBe(true);
    answers[0].next({ key: 'b.webp', url: '/files/b.webp' });
    answers[1].error(
      new HttpErrorResponse({ status: HttpStatusCode.PayloadTooLarge, error: { status: 413 } })
    );
    expect(drafts.busy()).toBe(false);
    expect(drafts.keys()).toEqual(['a.webp', 'b.webp']);
    expect(drafts.photos()[2]).toMatchObject({
      status: PhotoDraftStatus.Failed,
      error: PHOTO_FAILURES.byStatus?.[HttpStatusCode.PayloadTooLarge],
    });
    expect(drafts.changed()).toBe(true);
  });

  it('F-09 AC-4: moves and removes in the form; the save names the order @BKG-RES-003', () => {
    drafts.add([buildPhoto('b.jpg')]).subscribe();
    answers[0].next({ key: 'b.webp', url: '/files/b.webp' });
    drafts.move({ index: 1, offset: -1 });
    expect(drafts.keys()).toEqual(['b.webp', 'a.webp']);
    drafts.move({ index: 0, offset: -1 });
    expect(drafts.keys()).toEqual(['b.webp', 'a.webp']);
    drafts.remove(0);
    expect(drafts.keys()).toEqual(['a.webp']);
  });
});
