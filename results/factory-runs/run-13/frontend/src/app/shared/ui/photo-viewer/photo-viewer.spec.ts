import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Photo } from '@shared/api/generated/api-models';
import { PHOTO_VIEWER_TEXT } from './photo-viewer.constants';
import { PhotoViewer } from './photo-viewer';

const buildPhoto = (id: string): Photo => ({
  id,
  small: `/photos/${id}/small`,
  medium: `/photos/${id}/medium`,
  large: `/photos/${id}/large`,
});

@Component({
  imports: [PhotoViewer],
  template: `<button id="opener" type="button" (click)="open.set(true)">Відкрити</button>
    <ht-photo-viewer
      [(open)]="open"
      [(activeIndex)]="index"
      [photos]="photos()"
      [inFlow]="inFlow()"
      origin=""
    />`,
})
class Host {
  readonly open = signal(true);
  readonly index = signal(1);
  readonly inFlow = signal(false);
  readonly photos = signal([buildPhoto('a'), buildPhoto('b'), buildPhoto('c')]);
}

describe('PhotoViewer', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const find = <T extends HTMLElement = HTMLElement>(selector: string): T =>
    element.querySelector(selector) as T;
  const findButton = (label: string): HTMLButtonElement =>
    find<HTMLButtonElement>(`button[aria-label="${label}"]`);
  const readCounter = (): string => find('p')?.textContent?.trim() ?? '';
  const readShownSrc = (): string => find('[role="dialog"] img')?.getAttribute('src') ?? '';

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
    document.body.classList.remove('overflow-hidden');
  });

  it('F-12 AC-1: draws the template: a dim mask, the dialog named «Фото» with its photo, close, previous, next (not on phones), «N / M» and the thumbnails switch', () => {
    const dialog = find('[role="dialog"]');

    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-label')).toBe(PHOTO_VIEWER_TEXT.dialog);
    expect(dialog.parentElement?.classList.contains('bg-scrim/90')).toBe(true);
    expect(dialog.classList.contains('max-w-5xl')).toBe(true);
    expect(readShownSrc()).toBe('/photos/b/large');
    expect(findButton(PHOTO_VIEWER_TEXT.next).classList.contains('max-sm:hidden')).toBe(true);
    expect(findButton(PHOTO_VIEWER_TEXT.previous)).not.toBeNull();
    expect(findButton(PHOTO_VIEWER_TEXT.close)).not.toBeNull();
    expect(readCounter()).toBe('2 / 3');
    expect(find('button[aria-expanded]').textContent).toContain(PHOTO_VIEWER_TEXT.thumbnails);
  });

  it('F-40 AC-2: the thumbnails switch is above the strip and the next button lies left of it, white on the scrim', () => {
    const chip = find('button[aria-expanded]');
    const next = findButton(PHOTO_VIEWER_TEXT.next);

    expect(chip.classList.contains('z-10')).toBe(true);
    expect(chip.classList.contains('on-scrim')).toBe(true);
    expect(next.classList.contains('right-28')).toBe(true);
    expect(next.classList.contains('right-2')).toBe(false);
  });

  it('F-12 AC-1: lies over the page while open and has no box at all while closed', async () => {
    const host = find('ht-photo-viewer');
    expect(host.classList.contains('fixed')).toBe(true);

    fixture.componentInstance.open.set(false);
    await fixture.whenStable();

    expect(find('[role="dialog"]')).toBeNull();
    expect(host.classList.contains('contents')).toBe(true);
    expect(host.classList.contains('fixed')).toBe(false);
  });

  it('F-12 AC-2: moves to the next and the previous photo, the last and the first meeting, and the counter follows', async () => {
    findButton(PHOTO_VIEWER_TEXT.next).click();
    await fixture.whenStable();
    expect(readCounter()).toBe('3 / 3');
    expect(readShownSrc()).toBe('/photos/c/large');

    findButton(PHOTO_VIEWER_TEXT.next).click();
    await fixture.whenStable();
    expect(readCounter()).toBe('1 / 3');

    findButton(PHOTO_VIEWER_TEXT.previous).click();
    await fixture.whenStable();
    expect(readCounter()).toBe('3 / 3');
    expect(fixture.componentInstance.index()).toBe(2);
  });

  it('F-12 AC-2: moves with the arrow keys', async () => {
    const mask = find('[role="dialog"]').parentElement as HTMLElement;

    mask.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.index()).toBe(2);

    mask.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    mask.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.index()).toBe(0);
  });

  it('F-12 AC-2: a thumbnail opens its photo and is the current one; the switch hides and shows the strip', async () => {
    const thumbnails = [...element.querySelectorAll<HTMLButtonElement>('ul button')];
    expect(thumbnails.map(button => button.getAttribute('aria-label'))).toEqual([
      'Фото 1',
      'Фото 2',
      'Фото 3',
    ]);
    expect(thumbnails.map(button => button.getAttribute('aria-current'))).toEqual([
      null,
      'true',
      null,
    ]);

    thumbnails[2].click();
    await fixture.whenStable();
    expect(readCounter()).toBe('3 / 3');
    expect(findButton('Фото 3').getAttribute('aria-current')).toBe('true');

    find('button[aria-expanded]').click();
    await fixture.whenStable();
    expect(find('ul')).toBeNull();
    expect(find('button[aria-expanded]').getAttribute('aria-expanded')).toBe('false');

    find('button[aria-expanded]').click();
    await fixture.whenStable();
    expect(find('ul')).not.toBeNull();
  });

  it('F-12 AC-2: closes with the close button, Escape and a click outside the photo, but not with a click on it', async () => {
    find('[role="dialog"]').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(true);

    findButton(PHOTO_VIEWER_TEXT.close).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(false);

    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    (find('[role="dialog"]').parentElement as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(false);

    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    (find('[role="dialog"]').parentElement as HTMLElement).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('F-12 AC-2: starts the focus on the close button and keeps the page under it still while open', async () => {
    expect(document.activeElement).toBe(findButton(PHOTO_VIEWER_TEXT.close));
    expect(document.body.classList.contains('overflow-hidden')).toBe(true);

    fixture.componentInstance.open.set(false);
    await fixture.whenStable();

    expect(document.body.classList.contains('overflow-hidden')).toBe(false);
  });

  it('F-12 AC-1: with one photo it has no previous, next or thumbnails, only the photo, close and «1 / 1»', async () => {
    fixture.componentInstance.photos.set([buildPhoto('a')]);
    fixture.componentInstance.index.set(0);
    await fixture.whenStable();

    expect(findButton(PHOTO_VIEWER_TEXT.next)).toBeNull();
    expect(findButton(PHOTO_VIEWER_TEXT.previous)).toBeNull();
    expect(find('button[aria-expanded]')).toBeNull();
    expect(find('ul')).toBeNull();
    expect(readCounter()).toBe('1 / 1');
  });

  it('F-12 AC-2: a thumbnail whose file does not load leaves no broken frame, and the others stay', async () => {
    const listThumbnailImages = () => [...element.querySelectorAll('ul button img')];
    expect(listThumbnailImages()).toHaveLength(3);

    listThumbnailImages()[0].dispatchEvent(new Event('error'));
    await fixture.whenStable();

    expect(listThumbnailImages()).toHaveLength(2);
    expect(element.querySelectorAll('ul button')).toHaveLength(3);
  });

  it('F-12 AC-2: «Наступне фото» lies left of the thumbnails and returns to the screen edge once they are hidden', async () => {
    const readNext = (): DOMTokenList => findButton(PHOTO_VIEWER_TEXT.next).classList;
    expect(readNext().contains('right-28')).toBe(true);

    find('button[aria-expanded]').click();
    await fixture.whenStable();
    expect(readNext().contains('right-2')).toBe(true);
    expect(readNext().contains('right-28')).toBe(false);

    find('button[aria-expanded]').click();
    await fixture.whenStable();
    expect(readNext().contains('right-28')).toBe(true);
  });

  it('F-12 AC-1: drawn in the flow it takes no box, no focus and does not hold the page', async () => {
    fixture.componentInstance.inFlow.set(true);
    await fixture.whenStable();

    expect(find('ht-photo-viewer').classList.contains('contents')).toBe(true);
    expect(find('[role="dialog"]')).not.toBeNull();
    expect(document.body.classList.contains('overflow-hidden')).toBe(false);
  });
});
