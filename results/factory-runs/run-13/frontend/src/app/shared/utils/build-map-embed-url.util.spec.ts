import { describe, it, expect } from 'vitest';
import { environment } from '@env/environment';
import { buildMapEmbedUrl } from './build-map-embed-url.util';

describe('buildMapEmbedUrl', () => {
  it('F-21 AC-1: points the embedded map at the hotel’s coordinates', () => {
    const url = new URL(buildMapEmbedUrl({ latitude: 48.45, longitude: 24.57 }));
    expect(url.origin + url.pathname).toBe(environment.mapsUrl);
    expect(url.searchParams.get('q')).toBe('48.45,24.57');
    expect(url.searchParams.get('output')).toBe('embed');
  });
});
