import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AppRoute } from './app-route.enum';
import { buildRouteCommands } from './build-route-commands.util';

describe('buildRouteCommands', () => {
  it('links a path of several segments and its parameter as the router reads them', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const router = TestBed.inject(Router);
    const url = router.serializeUrl(
      router.createUrlTree(buildRouteCommands(AppRoute.AdminHotels, 'h-1'))
    );
    expect(url).toBe('/admin/hotels/h-1');
    expect(router.serializeUrl(router.createUrlTree(buildRouteCommands(AppRoute.Home)))).toBe('/');
  });
});
