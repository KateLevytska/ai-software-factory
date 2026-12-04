import { environment } from '@env/environment';
import { MapPlace } from '../models/map-place.model';

/** Google's embeddable map of a place, built only from its two numbers (no key needed). */
export function buildMapEmbedUrl(place: MapPlace): string {
  const query = encodeURIComponent(`${place.latitude},${place.longitude}`);
  return `${environment.mapsUrl}?q=${query}&output=embed`;
}
