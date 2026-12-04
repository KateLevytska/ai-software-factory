// A place on the map is a Google Maps link the admin pastes (DEF-FORM-02): the server reads the
// coordinates from it when it is saved. A short link (`maps.app.goo.gl`) is followed once, with a
// timeout; test support says where a short link leads, so a test needs no network.

/** The longest link accepted (the Google Maps links of DEF-FORM-02 are well below it). */
export const MAX_MAP_LINK_LENGTH = 2048;
/** How long the one request that follows a short link may take. */
const FOLLOW_TIMEOUT_MS = 3000;
const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}

/** Where short links lead; the product's own follows the link on the network. */
export interface MapLinks {
  /** The address a short link redirects to; `undefined` when it leads nowhere or cannot be reached in time. */
  follow(link: string): Promise<string | undefined>;
  /** Test support: a short link leads to the target, so no network is needed. */
  register(link: string, target: string): void;
  /** Test support: forgets these links; how many were known. */
  remove(links: readonly string[]): number;
  /** Test support: forgets every registered link; how many there were. */
  removeAll(): number;
}

type Fetcher = typeof fetch;

/** A request that failed on the network or ran out of time: the link cannot be read, whatever the reason. */
const isUnreachable = (error: unknown): boolean =>
  error instanceof TypeError ||
  ['TimeoutError', 'AbortError'].includes((error as { name?: string }).name ?? '');

export function createMapLinks(fetcher: Fetcher = fetch): MapLinks {
  const registered = new Map<string, string>();
  return {
    async follow(link) {
      const known = registered.get(link);
      if (known) return known;
      try {
        const answer = await fetcher(link, {
          redirect: 'manual',
          signal: AbortSignal.timeout(FOLLOW_TIMEOUT_MS),
        });
        return answer.headers.get('location') ?? undefined;
      } catch (error) {
        if (isUnreachable(error)) return undefined;
        throw error;
      }
    },
    register(link, target) {
      registered.set(link, target);
    },
    remove: links => links.filter(link => registered.delete(link)).length,
    removeAll() {
      const count = registered.size;
      registered.clear();
      return count;
    },
  };
}

/** `https://…` or `http://…` as an address; anything else is no link. */
export function parseHttpUrl(text: string, base?: string): URL | undefined {
  const url = URL.canParse(text, base) ? new URL(text, base) : undefined;
  return url && ['http:', 'https:'].includes(url.protocol) ? url : undefined;
}

const GOOGLE_HOST = /^(www\.|maps\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/;

/** A Google Maps address: a page of `google.<domain>/maps`, or `maps.google.<domain>`. */
const isGoogleMaps = (url: URL): boolean =>
  GOOGLE_HOST.test(url.hostname) &&
  (url.hostname.startsWith('maps.') || url.pathname.startsWith('/maps'));

/** A short link of the kind Google gives for sharing a place. */
const isShortLink = (url: URL): boolean =>
  url.hostname === 'maps.app.goo.gl' ||
  (url.hostname === 'goo.gl' && url.pathname.startsWith('/maps'));

const DECIMAL = '-?\\d{1,3}(?:\\.\\d+)?';
const PIN_IN_DATA = new RegExp(`!3d(${DECIMAL})!4d(${DECIMAL})`);
const VIEW_IN_PATH = new RegExp(`@(${DECIMAL}),(${DECIMAL})`);
const PAIR = new RegExp(`^\\s*(${DECIMAL})\\s*,\\s*(${DECIMAL})\\s*$`);
/** The query parameters Google puts a point in. */
const POINT_PARAMETERS = ['q', 'query', 'll', 'center', 'destination'];

function toCoordinates(match: RegExpExecArray | null): Coordinates | undefined {
  const latitude = Number(match?.[1]);
  const longitude = Number(match?.[2]);
  const isOnEarth = Math.abs(latitude) <= MAX_LATITUDE && Math.abs(longitude) <= MAX_LONGITUDE;
  return match && isOnEarth ? { latitude, longitude } : undefined;
}

/** The point a Google Maps address names: the pin of a place, else the centre of its view, else a `q=lat,lng`. */
function readCoordinates(url: URL): Coordinates | undefined {
  const path = url.pathname.replace(/%2c/gi, ',');
  const fromQuery = POINT_PARAMETERS.map(name => PAIR.exec(url.searchParams.get(name) ?? '')).find(
    Boolean
  );
  return (
    toCoordinates(PIN_IN_DATA.exec(path)) ??
    toCoordinates(VIEW_IN_PATH.exec(path)) ??
    toCoordinates(fromQuery ?? null)
  );
}

/** The coordinates a pasted link names; `undefined` for a link of another host or one without a point (a 422 at `mapLink`). */
export async function locateMapLink(
  mapLinks: MapLinks,
  link: string
): Promise<Coordinates | undefined> {
  const url = parseHttpUrl(link);
  if (!url) return undefined;
  if (isGoogleMaps(url)) return readCoordinates(url);
  if (!isShortLink(url)) return undefined;
  const target = await mapLinks.follow(link);
  const led = target ? parseHttpUrl(target, link) : undefined;
  return led && isGoogleMaps(led) ? readCoordinates(led) : undefined;
}
