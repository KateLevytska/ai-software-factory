import { DOCUMENT, NgOptimizedImage, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FocusTrap } from 'primeng/focustrap';
import { environment } from '@env/environment';
import { Photo } from '@shared/api/generated/api-models';
import { PhotoDirection } from '@shared/models/photo-direction.enum';
import { ModalHoldService } from '@shared/services/modal-hold-service/modal-hold-service';
import { Icon } from '@shared/ui/icon/icon';
import { PhotoImageState } from '@shared/ui/photo/photo-image-state';
import { findPhotoIndex } from '@shared/utils/find-photo-index.util';
import { PHOTO_VIEWER_CONFIG } from './photo-viewer.config';
import { PHOTO_VIEWER_PARTS, PHOTO_VIEWER_TEXT } from './photo-viewer.constants';

/** The class that keeps the page under the viewer still while it is open. */
const PAGE_HELD_CLASS = 'overflow-hidden';

/**
 * The design system's photo viewer (`ht-photo-viewer`): one photo of a hotel inside the screen on a dim
 * mask, with previous and next (the arrow keys too), close (Escape, a click outside), «N / M» and the
 * thumbnails on a strip over the photo's right edge behind the «Мініатюри» switch. `open` and
 * `activeIndex` are the screen's: the gallery opens it at the photo that was pressed. While it is open
 * the focus stays inside it, starts on the close button and goes back to what opened it; the page under
 * it does not scroll. `inFlow` draws it where it is (the design-system gallery) with none of that.
 */
@Component({
  selector: 'ht-photo-viewer',
  imports: [FocusTrap, Icon, NgOptimizedImage, NgTemplateOutlet],
  templateUrl: './photo-viewer.html',
  providers: [ModalHoldService],
  host: { '[class]': 'hostClass()' },
})
export class PhotoViewer {
  readonly photos = input.required<readonly Photo[]>();
  readonly open = model(false);
  /** The photo shown, counted from 0. */
  readonly activeIndex = model(0);
  readonly thumbnailsShown = model(true);
  readonly inFlow = input(false);
  /** Where the photos' paths lie: the API unless told otherwise. */
  readonly origin = input<string>(environment.apiBaseUrl);

  protected readonly text = PHOTO_VIEWER_TEXT;
  protected readonly parts = PHOTO_VIEWER_PARTS;
  protected readonly size = PHOTO_VIEWER_CONFIG;
  protected readonly directions = PhotoDirection;
  protected readonly hasSeveral = computed(() => this.photos().length > 1);
  protected readonly position = computed(() => this.activeIndex() + 1);
  protected readonly hasStrip = computed(() => this.hasSeveral() && this.thumbnailsShown());
  /** «Наступне фото» lies left of the thumbnails while they are shown, at the screen's edge otherwise. */
  protected readonly nextClass = computed(() =>
    this.hasStrip() ? PHOTO_VIEWER_PARTS.next : PHOTO_VIEWER_PARTS.nextAtEdge
  );
  protected readonly hostClass = computed(() =>
    this.open() && !this.inFlow() ? PHOTO_VIEWER_PARTS.hostOverlay : PHOTO_VIEWER_PARTS.hostFlow
  );
  protected readonly thumbnails = computed(() =>
    this.photos().map(photo => ({ id: photo.id, src: `${this.origin()}${photo.small}` }))
  );
  /** The photo shown and the default picture that takes its place when its file does not load (DEF-UI-11). */
  protected readonly image = new PhotoImageState(
    computed(() => this.photos()[this.activeIndex()] ?? null),
    this.origin,
    signal<string>(PHOTO_VIEWER_CONFIG.sizes).asReadonly()
  );

  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  private readonly modalHold = inject(ModalHoldService);
  private readonly document = inject(DOCUMENT);

  /** The focus starts on the close button once the viewer is drawn over the page. */
  private readonly focusClose = effect(() => {
    const button = this.closeButton();
    if (button && !this.inFlow()) untracked(() => button.nativeElement.focus());
  });

  /** The page under the open viewer stays where it was. */
  private readonly holdPage = effect(() => {
    const held = this.open() && !this.inFlow();
    untracked(() => this.document.body.classList.toggle(PAGE_HELD_CLASS, held));
  });

  private readonly releasePage = inject(DestroyRef).onDestroy(() =>
    this.document.body.classList.remove(PAGE_HELD_CLASS)
  );

  constructor() {
    this.modalHold.lockWhile(() => this.open() && !this.inFlow());
  }

  /** The thumbnails whose file did not load: each is left out, with no broken frame (FE-PERF-05). */
  protected readonly failedThumbnails = signal<Readonly<Record<string, boolean>>>({});

  protected failThumbnail(id: string): void {
    this.failedThumbnails.update(failed => ({ ...failed, [id]: true }));
  }

  protected close(): void {
    this.open.set(false);
  }

  protected closeOnMask(event: Event): void {
    if (event.target === event.currentTarget) this.close();
  }

  protected move(direction: PhotoDirection): void {
    this.activeIndex.set(findPhotoIndex(this.activeIndex(), this.photos().length, direction));
  }

  protected select(index: number): void {
    this.activeIndex.set(index);
  }

  protected toggleThumbnails(): void {
    this.thumbnailsShown.update(shown => !shown);
  }
}
