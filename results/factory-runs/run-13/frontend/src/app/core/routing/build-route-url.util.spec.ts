import { describe, it, expect } from 'vitest';
import { AppRoute } from './app-route.enum';
import { buildRouteUrl } from './build-route-url.util';

describe('buildRouteUrl', () => {
  it('builds the absolute URL of every route of the enum', () => {
    expect(buildRouteUrl(AppRoute.Home)).toBe('/');
    for (const route of Object.values(AppRoute)) expect(buildRouteUrl(route)).toBe(`/${route}`);
  });
});
