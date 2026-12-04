import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PhotoDraft, PhotoDraftStatus } from '@shared/models/photo-draft.model';
import { PHOTO_LIST_TEXT } from './photo-list-editor.constants';
import { PhotoListEditor, PhotoMove } from './photo-list-editor';

const PHOTOS: PhotoDraft[] = [
  { id: 'p-1', url: '/files/a.webp', key: 'a.webp', status: PhotoDraftStatus.Ready, error: null },
  { id: 'p-2', url: null, key: null, status: PhotoDraftStatus.Uploading, error: null },
  { id: 'p-3', url: null, key: null, status: PhotoDraftStatus.Failed, error: 'Завелике' },
];

describe('PhotoListEditor', () => {
  let fixture: ComponentFixture<PhotoListEditor>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PhotoListEditor] }).compileComponents();
    fixture = TestBed.createComponent(PhotoListEditor);
    fixture.componentRef.setInput('photos', PHOTOS);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-09 AC-4: marks the cover and shows each photo’s progress or error @BKG-RES-003', () => {
    expect(element.textContent).toContain(PHOTO_LIST_TEXT.cover);
    expect(element.querySelector('[role="status"]')?.textContent).toContain(
      PHOTO_LIST_TEXT.uploading
    );
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Завелике');
    expect(element.querySelectorAll('img').length).toBe(1);
  });

  it('F-09 AC-4: passes on the files chosen at once, a move and a removal', () => {
    const added: File[][] = [];
    const moves: PhotoMove[] = [];
    const removed: number[] = [];
    fixture.componentInstance.added.subscribe(files => added.push(files));
    fixture.componentInstance.moved.subscribe(move => moves.push(move));
    fixture.componentInstance.removed.subscribe(index => removed.push(index));
    const field = element.querySelector<HTMLInputElement>('input[type="file"]');
    if (!field) throw new Error('no file field');
    const files = [
      new File(['a'], 'a.jpg', { type: 'image/jpeg' }),
      new File(['b'], 'b.jpg', { type: 'image/jpeg' }),
    ];
    Object.defineProperty(field, 'files', { value: files, configurable: true });
    field.dispatchEvent(new Event('change'));
    element
      .querySelector<HTMLButtonElement>(`button[aria-label="${PHOTO_LIST_TEXT.later}"]`)
      ?.click();
    element
      .querySelectorAll<HTMLButtonElement>(`button[aria-label="${PHOTO_LIST_TEXT.remove}"]`)[2]
      ?.click();
    expect(added[0].map(file => file.name)).toEqual(['a.jpg', 'b.jpg']);
    expect(moves).toEqual([{ index: 0, offset: 1 }]);
    expect(removed).toEqual([2]);
  });

  it('F-09 AC-4: says when there is no photo', async () => {
    fixture.componentRef.setInput('photos', []);
    await fixture.whenStable();
    expect(element.textContent).toContain(PHOTO_LIST_TEXT.empty);
  });
});
