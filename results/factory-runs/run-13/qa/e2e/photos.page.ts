import { expect, type Locator, type Page } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import {
  NEXT_PHOTO,
  PREVIOUS_PHOTO,
  THUMBNAILS_SWITCH,
  VIEWER_COUNTER_START,
  VIEWER_NAME,
  type ViewerIndex,
} from '../support/photo-texts.ts';
import {
  GalleryVariant,
  VIEWER_COUNTER,
  ViewerState,
  buildAllPhotosName,
  buildOpenPhotoName,
  buildRemoveName,
  QUEUE_ADD_NAME,
  REMOVE_PREFIX,
  SAMPLE_PHOTO_COUNT,
} from '../support/photos-texts.ts';
import { measureScrimChipContrast } from '../support/theme.ts';

const VIEWER_SAMPLES = 2;
/** The order of a variant's place among those of the same number in the gallery: the default, then `two`, then `one`. */
const VARIANT_ORDER: Record<GalleryVariant, number> = {
  [GalleryVariant.Default]: 0,
  [GalleryVariant.Two]: 1,
  [GalleryVariant.One]: 2,
  [GalleryVariant.None]: 3,
};

/** The photo components of the gallery at /design-system: the viewer, the photo gallery and the photos queue. */
export class PhotosPage {
  readonly gallery: DesignSystemPage;
  /** Every photo viewer of the page: the two samples first, then the one a pressed photo opens. */
  readonly viewers: Locator;
  /** The dialogs of the viewer section only (its two samples). */
  readonly viewerDialogs: Locator;
  /** The photos queue's region, its add control and its rows. */
  readonly queue: Locator;
  readonly queueAdd: Locator;
  readonly queueRows: Locator;
  /** The photo gallery's region and every button in it. */
  readonly photoGallery: Locator;
  readonly galleryButtons: Locator;

  constructor(private readonly page: Page) {
    this.gallery = new DesignSystemPage(page);
    this.viewers = page.getByRole('dialog', { name: VIEWER_NAME, exact: true });
    this.viewerDialogs = this.page
      .getByRole('region', { name: GallerySection.PhotoViewer, exact: true })
      .getByRole('dialog', { name: VIEWER_NAME });
    this.queue = this.gallery.locateSection(GallerySection.PhotosQueue);
    this.queueAdd = this.queue.getByLabel(QUEUE_ADD_NAME).first();
    this.queueRows = this.queue.getByRole('listitem');
    this.photoGallery = this.gallery.locateSection(GallerySection.PhotoGallery);
    this.galleryButtons = this.photoGallery.getByRole('button');
  }

  async open(): Promise<void> {
    await this.gallery.open();
  }

  /** The viewer sample that shows the thumbnails or the one that hides them. */
  locateViewerSample(state: ViewerState): Locator {
    const samples = this.gallery.locateSection(GallerySection.PhotoViewer).getByRole('dialog');
    return samples.nth(state === ViewerState.ThumbnailsShown ? 0 : 1);
  }

  /** The viewer a pressed photo opened: it lies after the two samples. */
  locateOpenedViewer(): Locator {
    return this.viewers.nth(VIEWER_SAMPLES);
  }

  /** Waits until a pressed photo's viewer is on the page. */
  async waitForOpenedViewer(): Promise<void> {
    await expect(this.viewers).toHaveCount(VIEWER_SAMPLES + 1);
  }

  /** The place of a photo in a variant of the gallery (a button named «Відкрити фото N»). */
  locatePhoto(variant: GalleryVariant, position: number): Locator {
    return this.photoGallery
      .getByRole('button', { name: buildOpenPhotoName(position), exact: true })
      .nth(VARIANT_ORDER[variant]);
  }

  /** The chip «Усі фото · N» of the default variant (all of them) or of `two`. */
  locateAllPhotosChip(variant: GalleryVariant.Default | GalleryVariant.Two): Locator {
    const count = variant === GalleryVariant.Default ? SAMPLE_PHOTO_COUNT : 2;
    return this.photoGallery.getByRole('button', { name: buildAllPhotosName(count), exact: true });
  }

  /** Every chip «Усі фото · N» of the section, whatever N. */
  locateAllChips(): Locator {
    return this.photoGallery.getByRole('button', { name: /^Усі фото · \d+$/ });
  }

  /** The place of the `none` variant: the brand's default picture alone, last of the section's figures. */
  locateEmptyPlace(): Locator {
    return this.photoGallery.getByRole('figure').last();
  }

  /** The counter of a viewer whatever photo it shows («2 / 8», «3 / 8»…). */
  locateShownCounter(viewer: Locator): Locator {
    return viewer.getByText(VIEWER_COUNTER);
  }

  /** The row of a photo in the queue, found by its file name. */
  locateQueueRow(fileName: string): Locator {
    return this.queueRows.filter({ hasText: fileName });
  }

  locateRemoveButton(fileName: string): Locator {
    return this.queue.getByRole('button', { name: buildRemoveName(fileName) });
  }

  /** Every remove button of the queue, whichever photo it belongs to. */
  locateRemoveButtons(): Locator {
    return this.queue.getByRole('button', { name: REMOVE_PREFIX });
  }

  locateGalleryChip(name: string): Locator {
    return this.photoGallery.getByRole('button', { name });
  }

  locateViewer(index: ViewerIndex): Locator {
    return this.viewerDialogs.nth(index);
  }

  locateSwitch(viewer: Locator): Locator {
    return viewer.getByRole('button', { name: THUMBNAILS_SWITCH });
  }

  locateNext(viewer: Locator): Locator {
    return viewer.getByRole('button', { name: NEXT_PHOTO });
  }

  locatePrevious(viewer: Locator): Locator {
    return viewer.getByRole('button', { name: PREVIOUS_PHOTO });
  }

  /** The strip of thumbnails: the viewer's only list. */
  locateStrip(viewer: Locator): Locator {
    return viewer.getByRole('list');
  }

  /** The counter of a viewer with one exact text (the first photo's by default). */
  locateCounter(viewer: Locator, text: string = VIEWER_COUNTER_START): Locator {
    return viewer.getByText(text, { exact: true });
  }

  /** The contrast of a chip's text on the scrim surface: its computed colour against the theme's scrim token. */
  async readChipContrast(chip: Locator): Promise<number> {
    const textColour = await chip.evaluate(element => getComputedStyle(element).color);
    const scrimToken = await this.page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-scrim')
    );
    return measureScrimChipContrast(textColour, scrimToken);
  }
}
