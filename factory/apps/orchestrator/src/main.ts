// Starts the orchestrator API. Prototype defaults: fake provider, in-memory
// store, watchable step delay. POST /api/factory/reset re-seeds the demo baseline
// (P-01 → A-01 → P-02); the backlog appears once a human approves the decomposition.
import './runtime/node-check.ts';
import { resolve } from 'node:path';
import { auditPages } from './preview/page-audit.ts';
import type { PageAuditRequest } from './orchestrator/orchestrator.types.ts';
import { createFactory, FACTORY_ROOT, IsolationMode } from './factory.ts';
import { buildServer } from './api/server.ts';
import { Integrations } from './integrations/integrations.ts';
import { LabAutopilot } from './lab/autopilot.ts';
import { ProductPreview } from './preview/product-preview.ts';
import { AssetFolder, BrandAssets } from './project/assets.ts';
import { GitHubPullRequests, type PullRequestHost } from './runtime/pull-requests.ts';
import { ProductEnvironment, readInstallationSettings } from './runtime/environment.ts';
import { GitRepository } from './runtime/repository.ts';
import { HOTEL_PROJECT } from './seed/hotel-booking.ts';
import {
  EventType,
  ProviderKind,
  TaskState,
  RepositoryMode,
} from '../../../packages/contracts/src/index.ts';

const DEFAULT_PORT = 4300;
/** The fake agent's pace in the demo: slow enough to watch. */
const DEMO_STEP_MS = 700;

const port = Number(process.env['PORT'] ?? DEFAULT_PORT);
const stepMs = Number(process.env['FACTORY_STEP_MS'] ?? DEMO_STEP_MS);
const dbPath = process.env['FACTORY_DB'] ?? ':memory:';
// FACTORY_FRONTEND / FACTORY_BACKEND / FACTORY_QA=<path> switch a role's Quality Service
// from scripted outcomes to real gates on that layer root (e.g. ../../sandbox).
const resolveEnvPath = (name: string) =>
  process.env[name] ? resolve(process.env[name]) : undefined;
const roots = {
  ...(resolveEnvPath('FACTORY_FRONTEND')
    ? { frontendRoot: resolveEnvPath('FACTORY_FRONTEND') }
    : {}),
  ...(resolveEnvPath('FACTORY_BACKEND') ? { backendRoot: resolveEnvPath('FACTORY_BACKEND') } : {}),
  ...(resolveEnvPath('FACTORY_QA') ? { qaRoot: resolveEnvPath('FACTORY_QA') } : {}),
  ...(resolveEnvPath('FACTORY_CONTRACT')
    ? { contractPath: resolveEnvPath('FACTORY_CONTRACT') }
    : {}),
  // FACTORY_REPO=<path>: the product's git repository; runs record its revision and their diff.
  ...(resolveEnvPath('FACTORY_REPO') ? { repositoryRoot: resolveEnvPath('FACTORY_REPO') } : {}),
};

// FACTORY_PROVIDER=api | subscription runs real Claude agents (Claude Agent SDK) in the
// product repository FACTORY_WORKSPACE (default: project.yaml → repository.workspace).
const provider = (process.env['FACTORY_PROVIDER'] ?? ProviderKind.Fake) as ProviderKind;
if (!Object.values(ProviderKind).includes(provider))
  throw new Error('FACTORY_PROVIDER must be fake, api or subscription');
const real = provider !== ProviderKind.Fake;
const workspace =
  resolveEnvPath('FACTORY_WORKSPACE') ??
  (real ? resolve(FACTORY_ROOT, 'workspace', 'hotel-booking-app') : undefined);
const readNumberEnv = (name: string) => (process.env[name] ? Number(process.env[name]) : undefined);
// Pull requests of task branches: GitHub when the product repository has a GitHub origin
// and the GitHub CLI is signed in (npm run workspace:init -- --github), local otherwise.
const repoErrors: string[] = [];
const pullRequests: PullRequestHost | null =
  workspace && real
    ? await GitHubPullRequests.detect(workspace, text => repoErrors.push(text))
    : null;
const runOptions = {
  provider,
  ...(workspace ? { workspaceRoot: workspace } : {}),
  ...(pullRequests ? { pullRequests } : {}),
  ...(process.env['FACTORY_ISOLATION'] === IsolationMode.Shared
    ? { isolation: IsolationMode.Shared }
    : {}),
  ...(process.env['FACTORY_TESTING'] === 'off' ? { testing: false } : {}),
  ...(readNumberEnv('FACTORY_CONCURRENCY')
    ? { concurrency: readNumberEnv('FACTORY_CONCURRENCY') }
    : {}),
  ...(readNumberEnv('FACTORY_MAX_RUN_USD')
    ? { maxRunCostUsd: readNumberEnv('FACTORY_MAX_RUN_USD') }
    : {}),
  ...(readNumberEnv('FACTORY_MAX_QA_USD')
    ? { maxVerificationCostUsd: readNumberEnv('FACTORY_MAX_QA_USD') }
    : {}),
};

// The product under construction, running (real agents only): its backend and frontend dev
// servers with hot reload. FACTORY_PREVIEW=auto (default) starts them with the orchestrator,
// manual waits for the console, off disables them. The QA gates test this running product.
const previewMode = process.env['FACTORY_PREVIEW'] ?? 'auto';
// The Factory keeps the product's environment itself (run-3, case 13): database, ports.
const productEnvironment =
  workspace && real ? new ProductEnvironment({ workspaceRoot: workspace }) : null;
const environment = productEnvironment
  ? {
      repairDatabase: async () => {
        const report = await productEnvironment.repairDatabase();
        applyInstallationSettings();
        return report;
      },
      freePort: (busyPort: number) => productEnvironment.freePort(busyPort),
    }
  : null;
const preview =
  workspace && previewMode !== 'off'
    ? new ProductPreview({
        workspaceRoot: workspace,
        repository: new GitRepository(workspace),
        ...(environment ? { environment } : {}),
        ...(readNumberEnv('PREVIEW_BACKEND_PORT')
          ? { backendPort: readNumberEnv('PREVIEW_BACKEND_PORT') }
          : {}),
        ...(readNumberEnv('PREVIEW_FRONTEND_PORT')
          ? { frontendPort: readNumberEnv('PREVIEW_FRONTEND_PORT') }
          : {}),
      })
    : null;
if (preview) {
  process.env['API_URL'] ??= preview.urls.apiUrl;
  process.env['BASE_URL'] ??= preview.urls.baseUrl;
}
// The QA suites and the QA agent sign in as the installed admin with the installation's settings,
// never with values written into a test (run-4, case 26). Read again after every repair of the
// environment: the repair sets them when the product starts to ask for them (run-6, B-02).
function applyInstallationSettings(): void {
  if (!workspace) return;
  for (const [name, value] of Object.entries(
    readInstallationSettings(resolve(workspace, 'backend'))
  ))
    process.env[name] ??= value;
}
applyInstallationSettings();
// TESTING: QA verifies a merged task on the running product; merges migrate and restart it.
const product = preview
  ? {
      merged: (layers: readonly string[], files?: readonly string[]) =>
        preview.followMerge(layers, files),
      ready: () => preview.ensureRunning(),
      problem: () => preview.describeProblem(),
      // The design review photographs the screens of merged frontend work (run-6).
      ...(workspace
        ? {
            auditPages: (request: PageAuditRequest) =>
              auditPages(
                {
                  factoryRoot: FACTORY_ROOT,
                  workspaceRoot: workspace,
                  baseUrl: preview.urls.baseUrl,
                },
                request
              ),
          }
        : {}),
    }
  : undefined;
const productOptions = {
  ...(product ? { product } : {}),
  ...(environment ? { environment: { heal: () => environment.repairDatabase() } } : {}),
};

/** A finished task may have changed the running product: migrate, or restart a crashed server. */
const followTasks = (factory: ReturnType<typeof createFactory>) =>
  factory.bus.subscribe(event => {
    if (
      !preview ||
      event.type !== EventType.TaskStateChanged ||
      event.data['to'] !== TaskState.Done ||
      !event.taskId
    )
      return;
    const task = factory.store.findTask(event.taskId);
    if (task) void preview.followTaskDone(task);
  });

let factory = createFactory({ dbPath, stepMs, ...roots, ...runOptions, ...productOptions });
followTasks(factory);
// Each reset gets a fresh in-memory store; a file store keeps its history.
const reset = () => {
  factory.orchestrator.pause();
  factory = createFactory({
    dbPath: ':memory:',
    stepMs,
    ...roots,
    ...runOptions,
    ...productOptions,
  });
  followTasks(factory);
  integrations.attach();
  autopilot.attach();
};
// Add-on modules (e-mail, Jira, Figma; the GitHub pull requests above): they listen to the bus
// and use the public API only — see src/integrations/.
const integrations = new Integrations(() => factory, {
  factoryRoot: FACTORY_ROOT,
  project: HOTEL_PROJECT.id,
  pullRequests,
  workspaceRoot: workspace ?? null,
  consoleUrl: process.env['FACTORY_CONSOLE_URL'] ?? null,
});
integrations.attach();
// The Agent lab's autopilot: review and QA follow an agent's step by the person's plan (src/lab/).
const autopilot = new LabAutopilot(
  () => factory,
  resolve(FACTORY_ROOT, 'factory', 'projects', HOTEL_PROJECT.id, 'integrations', 'lab-plans.json')
);
autopilot.attach();

const assets = new BrandAssets({
  factoryRoot: FACTORY_ROOT,
  project: HOTEL_PROJECT.id,
  workspaceRoot: workspace ?? null,
});
/** The owner's photos of the home page's cards (DEF-UI-04), served by the product as samples. */
const cards = new BrandAssets({
  factoryRoot: FACTORY_ROOT,
  project: HOTEL_PROJECT.id,
  workspaceRoot: workspace ?? null,
  folder: AssetFolder.Cards,
});
const app = buildServer(() => factory, reset, {
  preview,
  assets,
  cards,
  workspaceRoot: workspace ?? null,
});
await app.register(integrations.routes());
await app.register(autopilot.routes());
await app.listen({ port, host: '127.0.0.1' });
// The dev servers run in their own process groups: stop them with the orchestrator.
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    void (preview?.stop() ?? Promise.resolve()).finally(() => process.exit(0));
  });
if (environment) {
  const checked = await environment.repairDatabase();
  for (const line of checked.fixed)
    process.stdout.write(`environment — fixed by the Factory: ${line}\n`);
  for (const line of checked.problems) process.stdout.write(`environment — needs you: ${line}\n`);
}
if (preview && previewMode === 'auto') void preview.start();
const modes = Object.values(factory.quality)
  .map(service => `${service.role} ${service.mode}`)
  .join(', ');
process.stdout.write(
  `orchestrator listening on http://127.0.0.1:${port} (provider ${provider}${workspace ? `, workspace ${workspace}` : `, step ${stepMs} ms`}; quality: ${modes})\n`
);
if (pullRequests)
  process.stdout.write(
    `pull requests: ${pullRequests.mode === RepositoryMode.Github ? pullRequests.url : 'local branches (no GitHub origin, or gh not signed in)'}${repoErrors.length ? ` — ${repoErrors.join('; ')}` : ''}\n`
  );
if (preview)
  process.stdout.write(
    `product preview (${previewMode}): site ${preview.urls.baseUrl}, API ${preview.urls.apiUrl} — status and logs in the console → Product\n`
  );
