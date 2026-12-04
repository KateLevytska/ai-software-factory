// How a photo is sent (DEF-IMG-01…05), read where the values live: the `photos` of the Factory
// defaults. The server's upload limit and the console's compression both come from here, so no
// layer keeps its own number.
import type { PhotoRules } from '../../../../packages/contracts/src/index.ts';
import type { YamlValue } from '../quality/yaml-lite.ts';
import { readFactoryDefaults } from './product-variables.ts';

type ValueMap = Readonly<Record<string, YamlValue>>;

const asMap = (value: YamlValue | undefined): ValueMap =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {};

function readNumber(values: ValueMap, key: string, path: string): number {
  const value = values[key];
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Error(`${path}.${key} must be a number in the Factory defaults`);
  return value;
}

function readText(values: ValueMap, key: string): string {
  const value = values[key];
  if (typeof value !== 'string' || !value)
    throw new Error(`photos.${key} must be text in the Factory defaults`);
  return value;
}

function readFormats(values: ValueMap): string[] {
  const formats = values['formats'];
  if (!Array.isArray(formats) || !formats.length || formats.some(item => typeof item !== 'string'))
    throw new Error('photos.formats must list MIME types in the Factory defaults');
  return formats.map(String);
}

/** The `photos` map as rules; a missing or wrong value stops the Factory instead of a guess. */
export function toPhotoRules(photos: YamlValue | undefined): PhotoRules {
  const values = asMap(photos);
  const quality = asMap(values['quality']);
  return {
    formats: readFormats(values),
    maxUploadBytes: readNumber(values, 'maxUploadBytes', 'photos'),
    outputFormat: readText(values, 'outputFormat'),
    targetBytes: readNumber(values, 'targetBytes', 'photos'),
    quality: {
      start: readNumber(quality, 'start', 'photos.quality'),
      floor: readNumber(quality, 'floor', 'photos.quality'),
      step: readNumber(quality, 'step', 'photos.quality'),
    },
    maxSidePx: readNumber(values, 'maxSidePx', 'photos'),
    downscaleStep: readNumber(values, 'downscaleStep', 'photos'),
    minScale: readNumber(values, 'minScale', 'photos'),
  };
}

/** The rules every product shares: global best practices (level 1 of 3, DEF-IMG-01). */
export const readPhotoRules = (factoryRoot: string): PhotoRules =>
  toPhotoRules(readFactoryDefaults(factoryRoot)['photos']);
