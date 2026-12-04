// B-09 AC-3: the coordinates a Google Maps link names (DEF-FORM-02), a short link followed once, and the registry test support keeps.
import { describe, expect, it } from 'vitest';
import { createMapLinks, locateMapLink } from '../../src/core/map-links.ts';

/** A network that is never reached: a test that needs it says what it answers. */
const NO_NETWORK = () => Promise.reject(new TypeError('fetch failed'));
const redirectTo = (location?: string) => () =>
  Promise.resolve(
    new Response(null, { status: 302, ...(location ? { headers: { location } } : {}) })
  );

const locate = (link: string) => locateMapLink(createMapLinks(NO_NETWORK), link);

const LVIV = { latitude: 49.84, longitude: 24.03 };

describe('the point of a Google Maps link', () => {
  it.each([
    ['the view of a place', 'https://www.google.com/maps/place/Lviv/@49.84,24.03,15z', LVIV],
    [
      'the pin before the view',
      'https://www.google.com/maps/place/X/@50,30,15z/data=!3d49.84!4d24.03',
      LVIV,
    ],
    ['a q parameter', 'https://www.google.com/maps?q=49.84,24.03', LVIV],
    [
      'a query parameter with spaces',
      'https://www.google.com/maps/search/?api=1&query=49.84%2C%2024.03',
      LVIV,
    ],
    [
      'a ll parameter',
      'https://maps.google.com/?ll=-33.86,151.21',
      { latitude: -33.86, longitude: 151.21 },
    ],
    ['an encoded comma', 'https://www.google.com/maps/@49.84%2C24.03,12z', LVIV],
    ['another country domain', 'https://www.google.com.ua/maps/@49.84,24.03,12z', LVIV],
    ['http', 'http://google.com/maps/@49.84,24.03,12z', LVIV],
  ])('B-09 AC-3: %s gives its coordinates', async (_name, link, point) => {
    expect(await locate(link)).toEqual(point);
  });

  it.each([
    ['a host that is not Google', 'https://example.com/maps/@49.84,24.03,12z'],
    ['a Google page that is not a map', 'https://www.google.com/search?q=49.84,24.03'],
    ['a place without a point', 'https://www.google.com/maps/place/Lviv'],
    ['a latitude off the earth', 'https://www.google.com/maps/@95.5,24.03,12z'],
    ['a longitude off the earth', 'https://www.google.com/maps/@49.84,181.5,12z'],
    ['a q that is no point', 'https://www.google.com/maps?q=Lviv'],
    ['a script', 'javascript:alert(1)'],
    ['text', 'Lviv, Ukraine'],
    ['a host that only ends like Google', 'https://evilgoogle.com/maps/@49.84,24.03,12z'],
    ['a short link of another host', 'https://bit.ly/abc'],
    ['an old short host without maps', 'https://goo.gl/other'],
  ])('B-09 AC-3: %s gives none', async (_name, link) => {
    expect(await locate(link)).toBeUndefined();
  });
});

describe('a short Google Maps link', () => {
  const SHORT = 'https://maps.app.goo.gl/abc123';
  const TARGET = 'https://www.google.com/maps/place/Lviv/@49.84,24.03,15z';

  it('B-09 AC-3: is followed once and its target read', async () => {
    const calls: unknown[] = [];
    const mapLinks = createMapLinks(url => {
      calls.push(url);
      return redirectTo(TARGET)();
    });

    expect(await locateMapLink(mapLinks, SHORT)).toEqual(LVIV);
    expect(calls).toEqual([SHORT]);
  });

  it('B-09 AC-3: an old goo.gl maps link is short too', async () => {
    const mapLinks = createMapLinks(redirectTo(TARGET));

    expect(await locateMapLink(mapLinks, 'https://goo.gl/maps/xyz')).toEqual(LVIV);
  });

  it.each([
    ['leads nowhere', redirectTo()],
    ['leads to another site', redirectTo('https://example.com/maps/@49.84,24.03,15z')],
    ['leads to a place without a point', redirectTo('https://www.google.com/maps/place/Lviv')],
    ['leads to a page of its own host', redirectTo('/maps/@49.84,24.03,15z')],
    ['cannot be reached', NO_NETWORK],
    ['takes too long', () => Promise.reject(new DOMException('timed out', 'TimeoutError'))],
  ])('B-09 AC-3: one that %s gives none', async (_name, fetcher) => {
    expect(await locateMapLink(createMapLinks(fetcher), SHORT)).toBeUndefined();
  });

  it('B-09 AC-3: a failure that is none of the network is not hidden', async () => {
    const mapLinks = createMapLinks(() => Promise.reject(new Error('boom')));

    await expect(locateMapLink(mapLinks, SHORT)).rejects.toThrow('boom');
  });

  it('B-09 AC-3: a registered link leads where the test said, without the network', async () => {
    const mapLinks = createMapLinks(() => Promise.reject(new Error('the network was used')));
    mapLinks.register(SHORT, TARGET);

    expect(await locateMapLink(mapLinks, SHORT)).toEqual(LVIV);
  });

  it('B-09 AC-3: forgetting counts the links that were known', () => {
    const mapLinks = createMapLinks(NO_NETWORK);
    mapLinks.register(SHORT, TARGET);
    mapLinks.register(`${SHORT}x`, TARGET);

    expect(mapLinks.remove([SHORT, 'https://maps.app.goo.gl/none'])).toBe(1);
    expect(mapLinks.removeAll()).toBe(1);
    expect(mapLinks.removeAll()).toBe(0);
  });
});
