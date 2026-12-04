import { buildApp } from './app.ts';
import { startWorker } from './core/worker.ts';

const app = await buildApp();
const stopWorker = startWorker(app.deps, error => app.log.error(error, 'The worker failed'));
app.addHook('onClose', async () => {
  stopWorker();
});
await app.listen({ port: app.deps.config.port, host: '0.0.0.0' });
