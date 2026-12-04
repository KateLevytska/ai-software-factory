// B-06 AC-2, AC-3: the type of a photo is its content, and the metadata of its container is left out.
import { describe, expect, it } from 'vitest';
import { RuleViolation } from '../../src/core/errors.ts';
import { createCleanPhoto, detectImageType, ImageType } from '../../src/core/photo-bytes.ts';
import {
  BUILDERS,
  buildJpeg,
  buildPng,
  buildWebp,
  isMetadataLeft,
  PICTURE,
} from '../support/photos.ts';

const findRefusal = (bytes: Buffer | undefined): RuleViolation => {
  try {
    createCleanPhoto(bytes);
  } catch (error) {
    return error as RuleViolation;
  }
  throw new Error('the bytes were accepted');
};

describe('detectImageType', () => {
  it('B-06 AC-2: names the type by the first bytes of each format', () => {
    for (const type of Object.values(ImageType))
      expect(detectImageType(BUILDERS[type]())).toBe(type);
  });

  it('B-06 AC-2: names nothing for a text, a RIFF file that is not WebP and an empty file', () => {
    const wave = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE')]);
    expect(detectImageType(Buffer.from('image/jpeg'))).toBeUndefined();
    expect(detectImageType(wave)).toBeUndefined();
    expect(detectImageType(Buffer.alloc(0))).toBeUndefined();
  });
});

describe('createCleanPhoto', () => {
  it('B-06 AC-3: drops EXIF, XMP, comments and what follows the end of a JPEG, and keeps its scan and JFIF header', () => {
    const { bytes, type } = createCleanPhoto(buildJpeg());

    expect(type).toBe(ImageType.Jpeg);
    expect(isMetadataLeft(bytes)).toBe(false);
    expect(bytes.includes(PICTURE)).toBe(true);
    expect(bytes.includes('JFIF')).toBe(true);
    expect(bytes.includes('quantisation')).toBe(true);
    expect(bytes.subarray(-2).equals(Buffer.from('ffd9', 'hex'))).toBe(true);
  });

  it('B-06 AC-3: drops the metadata chunks of a PNG and keeps its header, data and end', () => {
    const { bytes } = createCleanPhoto(buildPng());

    expect(isMetadataLeft(bytes)).toBe(false);
    for (const chunk of ['IHDR', 'IDAT', 'IEND']) expect(bytes.includes(chunk)).toBe(true);
    for (const chunk of ['eXIf', 'iTXt', 'tEXt']) expect(bytes.includes(chunk)).toBe(false);
  });

  it('B-06 AC-3: drops EXIF and XMP of a WebP, clears the flags that announce them and sizes the file again', () => {
    const { bytes } = createCleanPhoto(buildWebp());

    expect(isMetadataLeft(bytes)).toBe(false);
    expect(bytes.includes('EXIF')).toBe(false);
    expect(bytes.includes('XMP ')).toBe(false);
    expect(bytes.readUInt32LE(4)).toBe(bytes.length - 8);
  });

  it('B-06 AC-2: a file that has the signature of a type but not its structure is refused at the field photo', () => {
    const noScan = buildJpeg().subarray(0, buildJpeg().indexOf(Buffer.from('ffda', 'hex')));
    const brokenLength = Buffer.concat([
      Buffer.from('ffd8', 'hex'),
      Buffer.from('ffe1ffff00', 'hex'),
    ]);
    const notAMarker = Buffer.concat([
      Buffer.from('ffd8', 'hex'),
      Buffer.from('0102030405', 'hex'),
    ]);
    const pngWithoutHeader = Buffer.concat([buildPng().subarray(0, 8), buildPng().subarray(33)]);
    const pngWithoutEnd = buildPng().subarray(0, buildPng().length - 12);
    const webpTooShort = buildWebp().subarray(0, buildWebp().length - 4);
    const webpOfNoPicture = Buffer.from(buildWebp());
    webpOfNoPicture.write('JUNK', 12, 'latin1');
    const webpCutInTheMiddle = Buffer.from(buildWebp());
    webpCutInTheMiddle.writeUInt32LE(webpCutInTheMiddle.length - 8 - 3, 4);

    for (const bytes of [
      noScan,
      brokenLength,
      notAMarker,
      pngWithoutHeader,
      pngWithoutEnd,
      webpTooShort,
      webpOfNoPicture,
      webpCutInTheMiddle,
    ]) {
      const error = findRefusal(bytes);
      expect(error.status).toBe(422);
      expect(error.errors.map(problem => problem.field)).toEqual(['photo']);
    }
  });

  it('B-06 AC-2: no bytes at all is refused at the field photo', () => {
    expect(findRefusal(undefined).errors.map(problem => problem.field)).toEqual(['photo']);
  });
});
