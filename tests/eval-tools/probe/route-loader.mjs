export async function resolve(specifier, context, next) {
  if (specifier === 'fastify' && !context.parentURL?.includes('route-wrapper')) {
    const r = await next(specifier, context);
    return { ...r, url: r.url + '?__wrap=' + encodeURIComponent(r.url) };
  }
  return next(specifier, context);
}
export async function load(url, context, next) {
  const i = url.indexOf('?__wrap=');
  if (i >= 0) {
    const real = decodeURIComponent(url.slice(i + 8));
    const source = `import { appendFileSync } from 'node:fs';
import real from ${JSON.stringify(real)};
export * from ${JSON.stringify(real)};
function wrapped(...a) { const app = real(...a); app.addHook('onRoute', r => { try { appendFileSync(process.env.ROUTES_OUT, JSON.stringify({ method: r.method, url: r.url, schema: !!r.schema, body: !!r.schema?.body, query: !!r.schema?.querystring, params: !!r.schema?.params, response: !!r.schema?.response }) + '\\n'); } catch {} }); return app; }
Object.assign(wrapped, real);
export default wrapped; export const fastify = wrapped;`;
    return { format: 'module', source, shortCircuit: true };
  }
  return next(url, context);
}
