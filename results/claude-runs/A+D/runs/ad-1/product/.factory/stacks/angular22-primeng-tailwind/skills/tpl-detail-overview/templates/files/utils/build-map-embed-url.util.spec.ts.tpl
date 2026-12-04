import { describe, it, expect } from 'vitest';
import { buildMapEmbedUrl } from './build-map-embed-url.util';

describe('buildMapEmbedUrl', () => {
  it("embeds the place's coordinates", () => {
    expect(buildMapEmbedUrl({ latitude: 48.45, longitude: 24.55 })).toBe(
      'https://www.google.com/maps?q=48.45%2C24.55&output=embed'
    );
  });
});
