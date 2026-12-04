// A place on the map is the Google Maps link an admin pastes (DEF-FORM-02): the coordinates are read
// from it — a long link's `@lat,lng`, `!3dlat!4dlng`, `q=`/`ll=`/`query=` — and a short link
// (maps.app.goo.gl, goo.gl/maps) is followed once.

export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}

const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;
const NUMBER = '(-?\\d{1,3}(?:\\.\\d+)?)';
const COORDINATE_PATTERNS: readonly RegExp[] = [
  new RegExp(`!3d${NUMBER}!4d${NUMBER}`),
  new RegExp(`@${NUMBER},${NUMBER}`),
  new RegExp(`[?&](?:q|ll|query|center|destination)=${NUMBER}(?:,|%2C)\\s*${NUMBER}`, 'i'),
];
const GOOGLE_MAPS_HOST = /^(?:www\.)?google\.[a-z.]+$|^maps\.google\.[a-z.]+$/;
const SHORT_LINK_HOST = /^(?:maps\.app\.goo\.gl|goo\.gl)$/;
const HTTP_PROTOCOL = /^https?:$/;
const SHORT_LINK_TIMEOUT_MS = 5000;

const readUrl = (link: string): URL | null => (URL.canParse(link) ? new URL(link) : null);

const isInRange = ({ latitude, longitude }: Coordinates): boolean =>
  Math.abs(latitude) <= MAX_LATITUDE && Math.abs(longitude) <= MAX_LONGITUDE;

/** The coordinates of a long Google Maps link; null for any other link. */
export function parseMapCoordinates(link: string): Coordinates | null {
  const url = readUrl(link);
  if (!url || !HTTP_PROTOCOL.test(url.protocol) || !GOOGLE_MAPS_HOST.test(url.hostname))
    return null;
  const text = decodeURIComponent(url.href);
  for (const pattern of COORDINATE_PATTERNS) {
    const match = pattern.exec(text);
    const found = match && { latitude: Number(match[1]), longitude: Number(match[2]) };
    if (found && isInRange(found)) return found;
  }
  return null;
}

/** Whether the link is a short Google Maps link that leads to a long one. */
export function isShortMapLink(link: string): boolean {
  const url = readUrl(link);
  return Boolean(url && url.protocol === 'https:' && SHORT_LINK_HOST.test(url.hostname));
}

/** Follows a short link once (no further redirects) and answers its target. */
export async function followShortLink(link: string): Promise<string | null> {
  const response = await fetch(link, {
    redirect: 'manual',
    signal: AbortSignal.timeout(SHORT_LINK_TIMEOUT_MS),
  });
  return response.headers.get('location');
}
