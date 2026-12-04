// DEF-SEC-01, DEF-SEC-05, DEF-SEC-08: what a production API refuses to start with, and its headers.
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/core/config.ts';
import { buildSecurityHeaders } from '../../src/core/security-headers.ts';

const BASE = {
  DATABASE_URL: 'postgres://localhost/x',
  TOKEN_SECRET: 'a-random-secret-of-at-least-32-characters',
};

describe('the configuration of a production API', () => {
  it('refuses the example token secret and a short one', () => {
    expect(() =>
      loadConfig({ ...BASE, NODE_ENV: 'production', TOKEN_SECRET: 'dev-only-change-me' })
    ).toThrow(/at least 32 characters/);
    expect(() => loadConfig({ ...BASE, NODE_ENV: 'production', TOKEN_SECRET: 'short' })).toThrow();
    expect(loadConfig({ ...BASE, TOKEN_SECRET: 'dev-only-change-me' }).tokenSecret).toBe(
      'dev-only-change-me'
    );
  });

  it('refuses the test routes in production', () => {
    expect(() => loadConfig({ ...BASE, NODE_ENV: 'production', ENABLE_TEST_SUPPORT: '1' })).toThrow(
      /ENABLE_TEST_SUPPORT/
    );
    expect(loadConfig({ ...BASE, ENABLE_TEST_SUPPORT: '1' }).enableTestSupport).toBe(true);
  });

  it('reads the client IP only through the proxies it names', () => {
    expect(loadConfig(BASE).trustedProxies).toEqual([]);
    expect(loadConfig({ ...BASE, TRUSTED_PROXIES: '127.0.0.1, 10.0.0.5' }).trustedProxies).toEqual([
      '127.0.0.1',
      '10.0.0.5',
    ]);
  });
});

describe('the security headers', () => {
  it('forbid sniffing and framing everywhere, and add HSTS in production', () => {
    const local = buildSecurityHeaders(false);
    expect(local['x-content-type-options']).toBe('nosniff');
    expect(local['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(local['strict-transport-security']).toBeUndefined();
    expect(buildSecurityHeaders(true)['strict-transport-security']).toMatch(/^max-age=\d+/);
  });
});
