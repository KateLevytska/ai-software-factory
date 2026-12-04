// Headers every response of the API carries (DEF-SEC-08): a browser never sniffs a type, frames
// the API or sends a referrer; HSTS once the API is served over HTTPS in production.
import type { FastifyInstance } from 'fastify';

const HSTS_MAX_AGE_SECONDS = 31_536_000;

/** The headers of every response; HSTS only in production. */
export function buildSecurityHeaders(production: boolean): Record<string, string> {
  return {
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
    ...(production
      ? { 'strict-transport-security': `max-age=${HSTS_MAX_AGE_SECONDS}; includeSubDomains` }
      : {}),
  };
}

export function installSecurityHeaders(app: FastifyInstance, production: boolean): void {
  const headers = buildSecurityHeaders(production);
  app.addHook('onSend', async (_request, reply) => {
    reply.headers(headers);
  });
}
