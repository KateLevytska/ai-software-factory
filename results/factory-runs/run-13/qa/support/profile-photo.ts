import { expect, type APIRequestContext, type Page } from '@playwright/test';
import type { Made } from './accounts.ts';
import { readStoredSession } from './browser-session.ts';
import { buildOtherBytes, buildPhoto, OtherKind, PhotoFormat } from './photos.ts';
import { readProfile, type Profile } from './profile.ts';

const SAMPLE_SIDE_PX = 64;
const SAMPLE_QUALITY = 0.9;
const BASE64_PREFIX = /^data:[^,]*,/;

/** A file as a person picks it in the file dialog: its name, its type and its bytes. */
export interface ChosenFile {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}

/** The file name a photo of a format is picked with. */
const FILE_EXTENSION: Record<PhotoFormat, string> = {
  [PhotoFormat.Jpeg]: 'jpg',
  [PhotoFormat.Png]: 'png',
  [PhotoFormat.Webp]: 'webp',
};

/**
 * A real picture of the format, drawn and encoded by the browser (the product decodes it before it sends
 * it, so bytes that only look like an image would be refused). The page must be on the web app's origin.
 */
export async function buildBrowserPhoto(
  page: Page,
  format: PhotoFormat,
  sidePx: number = SAMPLE_SIDE_PX
): Promise<ChosenFile> {
  const dataUrl = await page.evaluate(
    ({ type, side, quality }) => {
      const canvas = document.createElement('canvas');
      canvas.width = side;
      canvas.height = side;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('the browser has no 2d canvas');
      const gradient = context.createLinearGradient(0, 0, side, side);
      gradient.addColorStop(0, '#d94f30');
      gradient.addColorStop(1, '#2f5fd0');
      context.fillStyle = gradient;
      context.fillRect(0, 0, side, side);
      return canvas.toDataURL(type, quality);
    },
    { type: format, side: sidePx, quality: SAMPLE_QUALITY }
  );
  return {
    fileName: `qa-photo.${FILE_EXTENSION[format]}`,
    mimeType: format,
    buffer: Buffer.from(dataUrl.replace(BASE64_PREFIX, ''), 'base64'),
  };
}

/** A decodable PNG of exactly `totalBytes` bytes (a padded chunk the browser ignores), for a photo at or past the size limit. */
export function buildPngOfSize(totalBytes: number): ChosenFile {
  const photo = buildPhoto(PhotoFormat.Png, { totalBytes });
  return { fileName: 'qa-photo.png', mimeType: PhotoFormat.Png, buffer: photo.bytes };
}

/** A file that is none of the accepted types, by the kind it is. */
export interface OtherTypeFile {
  name: string;
  file: ChosenFile;
}

/** Files of a type outside `photos.formats`, each with the type its name and its bytes say. */
export function buildOtherTypeFiles(): OtherTypeFile[] {
  return [
    { kind: OtherKind.Gif, mimeType: 'image/gif', extension: 'gif' },
    { kind: OtherKind.Pdf, mimeType: 'application/pdf', extension: 'pdf' },
    { kind: OtherKind.Text, mimeType: 'text/plain', extension: 'txt' },
  ].map(row => ({
    name: `a ${row.extension.toUpperCase()} file`,
    file: {
      fileName: `qa-file.${row.extension}`,
      mimeType: row.mimeType,
      buffer: buildOtherBytes(row.kind),
    },
  }));
}

/** The profile the server keeps for the user the browser is signed in as; its photo is registered for the cleanup. */
export async function readStoredProfile(
  page: Page,
  api: APIRequestContext,
  made: Made
): Promise<Profile> {
  const session = await readStoredSession(page);
  if (!session) throw new Error('the browser holds no session');
  const profile = await readProfile(api, session.accessToken);
  if (profile.photo) made.photoIds.push(profile.photo.id);
  return profile;
}

/**
 * Waits until the server keeps a photo for the user the browser is signed in as (one other than `except`,
 * when it is given) and returns its id; the photo is registered for the cleanup.
 */
export async function waitForStoredPhotoId(
  visit: { page: Page; api: APIRequestContext; made: Made },
  except?: string
): Promise<string> {
  let photoId = '';
  await expect
    .poll(async () => {
      const stored = (await readStoredProfile(visit.page, visit.api, visit.made)).photo?.id;
      photoId = stored && stored !== except ? stored : '';
      return photoId;
    })
    .not.toBe('');
  return photoId;
}
