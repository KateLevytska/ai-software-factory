import { environment } from '@env/environment';
import type { GeoPoint } from '@shared/api/generated/api-models';
import { MAP_CONFIG } from '@shared/config/map.config';

/** The address of Google's embedded map of a place (DEF-FORM-02): the coordinates the server read from the admin's link. */
export function buildMapEmbedUrl(place: GeoPoint): string {
  return `${environment.mapsUrl}?q=${place.latitude},${place.longitude}&z=${MAP_CONFIG.zoom}&output=embed`;
}
