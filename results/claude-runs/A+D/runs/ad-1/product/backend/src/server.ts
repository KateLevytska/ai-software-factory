import { buildApp } from './app.ts';

const app = await buildApp();
await app.listen({ port: app.deps.config.port, host: '0.0.0.0' });
