import { describe, it, expect, beforeEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { PhotoQueueItem } from '@shared/models/photo-queue-item.model';
import { PHOTOS_QUEUE_TEXT } from './photos-queue.constants';
import { PhotosQueue } from './photos-queue';

const KILOBYTE = 1024;
const buildItem = (id: string, extra: Partial<PhotoQueueItem> = {}): PhotoQueueItem => ({
  id,
  name: `${id}.webp`,
  sizeBytes: 184 * KILOBYTE,
  previewUrl: `/samples/${id}.webp`,
  ...extra,
});

describe('PhotosQueue', () => {
  let fixture: ComponentFixture<PhotosQueue>;
  let element: HTMLElement;

  const findButton = (label: string): HTMLButtonElement =>
    element.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;
  const listRows = (): HTMLElement[] => [...element.querySelectorAll<HTMLElement>('ul > li')];

  async function show(items: PhotoQueueItem[]): Promise<void> {
    fixture.componentRef.setInput('items', items);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PhotosQueue],
      providers: [{ provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale }],
    }).compileComponents();
    fixture = TestBed.createComponent(PhotosQueue);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-12 AC-1: with no photo it shows «Додати фото» with the formats and the limit, and says the default picture will show', () => {
    const label = element.querySelector('label') as HTMLElement;
    const input = label.querySelector('input') as HTMLInputElement;

    expect(label.textContent).toContain(PHOTOS_QUEUE_TEXT.add);
    expect(label.textContent).toContain('JPG, PNG або WebP, до 2 МБ');
    expect(PRODUCT_CONFIG.photos.maxUploadBytes).toBe(2 * 1024 * 1024);
    expect(input.multiple).toBe(true);
    expect(input.accept).toBe(PRODUCT_CONFIG.photos.formats.join(','));
    expect(element.querySelector('ul')).toBeNull();
    expect(element.textContent).toContain(PHOTOS_QUEUE_TEXT.empty);
  });

  it('F-12 AC-1: the template’s root is the component’s own box: the host has none, so a class the form gives goes to the root', () => {
    expect(element.classList.contains('contents')).toBe(true);
    expect(element.firstElementChild?.classList.contains('flex-col')).toBe(true);
  });

  it('F-12 AC-1: a saved photo shows its thumbnail, name and size, and only the first is «Головне»', async () => {
    await show([buildItem('a'), buildItem('b')]);
    const rows = listRows();

    expect(rows).toHaveLength(2);
    expect(rows[0].querySelector('img')?.getAttribute('src')).toBe('/samples/a.webp');
    expect(rows[0].textContent).toContain('a.webp');
    expect(rows[0].textContent?.replace(/\s+/g, ' ')).toContain('184 КБ · Головне');
    expect(rows[1].textContent).toContain('184 КБ');
    expect(rows[1].textContent).not.toContain('Головне');
    expect(element.textContent).not.toContain(PHOTOS_QUEUE_TEXT.empty);
  });

  it('F-12 AC-3: up, down and remove report the photo’s id; the first cannot go up and the last cannot go down', async () => {
    await show([buildItem('a'), buildItem('b'), buildItem('c')]);
    const up: string[] = [];
    const down: string[] = [];
    const removed: string[] = [];
    fixture.componentInstance.movedUp.subscribe(id => up.push(id));
    fixture.componentInstance.movedDown.subscribe(id => down.push(id));
    fixture.componentInstance.removed.subscribe(id => removed.push(id));

    expect(findButton(PHOTOS_QUEUE_TEXT.up('a.webp')).disabled).toBe(true);
    expect(findButton(PHOTOS_QUEUE_TEXT.down('c.webp')).disabled).toBe(true);
    findButton(PHOTOS_QUEUE_TEXT.up('a.webp')).click();
    findButton(PHOTOS_QUEUE_TEXT.up('b.webp')).click();
    findButton(PHOTOS_QUEUE_TEXT.down('b.webp')).click();
    findButton(PHOTOS_QUEUE_TEXT.remove('c.webp')).click();

    expect(up).toEqual(['b']);
    expect(down).toEqual(['b']);
    expect(removed).toEqual(['c']);
  });

  it('F-12 AC-3: every button names its photo, so no two rows have a button with one name', async () => {
    await show([buildItem('a'), buildItem('b')]);

    const names = [...element.querySelectorAll('ul button')].map(button =>
      button.getAttribute('aria-label')
    );

    expect(names).toHaveLength(6);
    expect(new Set(names).size).toBe(6);
  });

  it('F-12 AC-3: a photo on its way shows its progress and only remove', async () => {
    await show([buildItem('a'), buildItem('b', { progress: 60 })]);
    const row = listRows()[1];
    const bar = row.querySelector('[role="progressbar"]') as HTMLElement;

    expect(bar.getAttribute('aria-valuenow')).toBe('60');
    expect(bar.getAttribute('aria-valuemin')).toBe('0');
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect((bar.firstElementChild as HTMLElement).style.width).toBe('60%');
    expect(
      [...row.querySelectorAll('button')].map(button => button.getAttribute('aria-label'))
    ).toEqual([PHOTOS_QUEUE_TEXT.remove('b.webp')]);
  });

  it('F-12 AC-3: a refused photo shows its own message as an alert in the danger frame, and only remove', async () => {
    await show([
      buildItem('a'),
      buildItem('big', { error: 'Фото до 2 МБ — оберіть менше або зменште його' }),
    ]);
    const row = listRows()[1];

    expect(row.classList.contains('border-danger')).toBe(true);
    expect(row.querySelector('[role="alert"]')?.textContent).toBe(
      'Фото до 2 МБ — оберіть менше або зменште його'
    );
    expect(row.querySelector('img')).toBeNull();
    expect(row.querySelectorAll('button')).toHaveLength(1);
    expect(listRows()[0].classList.contains('border-danger')).toBe(false);
  });

  it('F-12 AC-3: a preview that does not load is left out, the row keeps its name and buttons', async () => {
    await show([buildItem('a'), buildItem('b')]);
    expect(listRows()[0].querySelector('img')).not.toBeNull();

    listRows()[0].querySelector('img')?.dispatchEvent(new Event('error'));
    await fixture.whenStable();

    expect(listRows()[0].querySelector('img')).toBeNull();
    expect(listRows()[0].textContent).toContain('a.webp');
    expect(listRows()[1].querySelector('img')).not.toBeNull();
  });

  it('F-12 AC-3: the files chosen are reported together, in order, and the input is cleared so the same file can be chosen again', () => {
    const chosen: File[][] = [];
    fixture.componentInstance.filesChosen.subscribe(files => chosen.push(files));
    const input = element.querySelector('input[type="file"]') as HTMLInputElement;
    const first = new File(['a'], 'a.png', { type: 'image/png' });
    const second = new File(['b'], 'b.jpg', { type: 'image/jpeg' });

    Object.defineProperty(input, 'files', { value: [first, second], configurable: true });
    input.dispatchEvent(new Event('change'));

    expect(chosen).toEqual([[first, second]]);
    expect(input.value).toBe('');
  });

  it('F-12 AC-3: choosing nothing reports nothing', () => {
    const chosen: File[][] = [];
    fixture.componentInstance.filesChosen.subscribe(files => chosen.push(files));
    const input = element.querySelector('input[type="file"]') as HTMLInputElement;

    Object.defineProperty(input, 'files', { value: [], configurable: true });
    input.dispatchEvent(new Event('change'));

    expect(chosen).toEqual([]);
  });

  it('F-34 AC-2: a photo already saved has no size to show, so its first row says only «Головне»', async () => {
    await show([buildItem('a', { sizeBytes: null }), buildItem('b', { sizeBytes: undefined })]);
    const rows = listRows();

    expect(rows[0].textContent?.replace(/\s+/g, ' ')).toContain('Головне');
    expect(rows[0].textContent).not.toContain('КБ');
    expect(rows[1].textContent).not.toContain('КБ');
  });
});
