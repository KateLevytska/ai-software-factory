import { signal } from '@angular/core';
import type { BrandUploads } from '@shared/models/approval.model';
import type { PhotoRules } from '@contracts';
import { analyseLogo, type LogoAnalysis } from '@shared/utils/analyse-logo.util';
import { encodePhotoForUpload } from '@shared/utils/encode-photo-for-upload.util';

/** A file of the brand the person may replace one by one. */
export type BrandFile = Exclude<keyof BrandUploads, 'cardPhotos'>;

const LOGO: BrandFile = 'logo';
/** The photos a person may replace one by one, found by their slot in brand.photos. */
export const PHOTOS: readonly BrandFile[] = [
  'auth-background',
  'hero-background',
  'profile-background',
  'resource-background',
];

/** `image/webp` → `.webp`: the name the server saves the encoded photo under. */
const toExtension = (type: string): string => `.${type.split('/').pop() ?? ''}`;

/**
 * Her photo as the product sends one (DEF-IMG-01): WebP of the best quality that fits the target.
 * The file keeps her name with the new format's extension; a browser that cannot encode keeps hers.
 */
async function encodePhoto(file: File, rules: PhotoRules): Promise<File> {
  const encoded = await encodePhotoForUpload(file, rules);
  if (encoded === file) return file;
  const name = file.name.replace(/\.[^.]*$/, '') + toExtension(encoded.type);
  return new File([encoded], name, { type: encoded.type });
}

/** Too large for the server; without rules the server's own limit decides. */
const isTooLarge = (file: File, rules: PhotoRules | null): boolean =>
  Boolean(rules && file.size > rules.maxUploadBytes);

const without = <T extends object>(record: T, key: keyof T): T =>
  Object.fromEntries(Object.entries(record).filter(([text]) => text !== key)) as T;

/** Her logo as the card shows it: the picture she chose beside what the product will use. */
export interface ChosenLogo {
  /** The picture she chose (a raster one is traced). */
  readonly originalUrl: string;
  readonly analysis: LogoAnalysis;
}

/**
 * The files the person chose on the brand card instead of the designer's (DEF-UI-04): the
 * uploads, their previews (object URLs, released when replaced or on leave) and her logo, traced
 * into an SVG when it is a picture and read for its colours (run-8 BUG-38). Created in the card's
 * field, so its signals live with it.
 */
export class ChosenFiles {
  private readonly uploadsState = signal<BrandUploads>({});
  private readonly previewsState = signal<Partial<Record<BrandFile, string>>>({});
  private readonly tooLargeState = signal<BrandFile | null>(null);
  private readonly cardPreviewsState = signal<readonly string[]>([]);
  private readonly cardsTooLargeState = signal(false);
  private readonly logoState = signal<ChosenLogo | null>(null);

  readonly uploads = this.uploadsState.asReadonly();
  readonly previews = this.previewsState.asReadonly();
  readonly tooLarge = this.tooLargeState.asReadonly();
  /** Object URLs of the chosen card photos, in card order. */
  readonly cardPreviews = this.cardPreviewsState.asReadonly();
  readonly cardsTooLarge = this.cardsTooLargeState.asReadonly();
  readonly logo = this.logoState.asReadonly();
  /** A photo is being compressed: the card says so until it is ready. */
  private readonly busyState = signal(false);
  readonly busy = this.busyState.asReadonly();

  /**
   * Takes a file of a kind: her logo is traced and read first, a photo compressed (run-8 BUG-38).
   * False: even so it is larger than the server takes.
   */
  async choose(kind: BrandFile, file: File, rules: PhotoRules | null): Promise<boolean> {
    const used = await this.whileBusy(() => this.prepare(kind, file, rules));
    const tooLarge = isTooLarge(used, rules);
    this.tooLargeState.set(tooLarge ? kind : null);
    if (tooLarge) {
      if (kind === LOGO) this.dropLogo();
      return false;
    }
    this.release(kind);
    this.previewsState.update(all => ({ ...all, [kind]: URL.createObjectURL(used) }));
    this.uploadsState.update(all => ({ ...all, [kind]: used }));
    return true;
  }

  remove(kind: BrandFile): void {
    this.release(kind);
    if (kind === LOGO) this.dropLogo();
    this.previewsState.update(all => without(all, kind));
    this.uploadsState.update(all => without(all, kind));
  }

  /** The card photos in their order, each compressed; one still too large refuses them all. */
  async chooseCards(files: readonly File[], rules: PhotoRules | null): Promise<boolean> {
    const photos = await this.whileBusy(() => this.encodeAll(files, rules));
    const tooLarge = photos.some(photo => isTooLarge(photo, rules));
    this.cardsTooLargeState.set(tooLarge);
    if (tooLarge) return false;
    this.releaseCards();
    this.cardPreviewsState.set(photos.map(photo => URL.createObjectURL(photo)));
    this.uploadsState.update(all => ({ ...all, cardPhotos: photos }));
    return true;
  }

  removeCards(): void {
    this.releaseCards();
    this.cardPreviewsState.set([]);
    this.uploadsState.update(all => without(all, 'cardPhotos'));
  }

  /** Every object URL, when the card goes. */
  releaseAll(): void {
    [...Object.values(this.previews()), ...this.cardPreviews()].forEach(url =>
      URL.revokeObjectURL(url)
    );
    this.dropLogo();
  }

  private prepare(kind: BrandFile, file: File, rules: PhotoRules | null): Promise<File> {
    if (kind === LOGO) return this.takeLogo(file);
    return rules && PHOTOS.includes(kind) ? encodePhoto(file, rules) : Promise.resolve(file);
  }

  /** One after another: the browser encodes one photo at a time without freezing the card. */
  private async encodeAll(files: readonly File[], rules: PhotoRules | null): Promise<File[]> {
    if (!rules) return [...files];
    const photos: File[] = [];
    for (const file of files) photos.push(await encodePhoto(file, rules));
    return photos;
  }

  private async whileBusy<T>(work: () => Promise<T>): Promise<T> {
    this.busyState.set(true);
    try {
      return await work();
    } finally {
      this.busyState.set(false);
    }
  }

  private async takeLogo(file: File): Promise<File> {
    const analysis = await analyseLogo(file);
    this.dropLogo();
    this.logoState.set({ originalUrl: URL.createObjectURL(file), analysis });
    return analysis.file;
  }

  private dropLogo(): void {
    const logo = this.logo();
    if (logo) URL.revokeObjectURL(logo.originalUrl);
    this.logoState.set(null);
  }

  private releaseCards(): void {
    this.cardPreviews().forEach(url => URL.revokeObjectURL(url));
  }

  private release(kind: BrandFile): void {
    const url = this.previews()[kind];
    if (url) URL.revokeObjectURL(url);
  }
}
