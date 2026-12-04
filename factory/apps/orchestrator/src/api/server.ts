// HTTP API of the orchestrator (thesis 3.3.1): commands change state through the
// orchestrator; reads come from the store; live updates stream over SSE with
// replay from the event log after a reconnect (thesis 3.5).
import Fastify, { type FastifyInstance, type FastifyReply } from 'fastify';
import {
  FactoryMode,
  REVIEWER_ROLES,
  HumanDecisionKind,
  PreviewServiceName,
  TaskState,
  PreviewServiceState,
  PREVIEW_ACTIONS,
} from '../../../../packages/contracts/src/index.ts';
import type {
  AgentRole,
  Effort,
  BrandVariantChoice,
  BrandVariantsRequest,
  HumanDecisionRequest,
  IncorrectFindingRequest,
  LabStepRequest,
  NewLabExperimentRequest,
  AdoptDraftRequest,
  ApprovalView,
  NewTaskRequest,
  TaskPriority,
} from '../../../../packages/contracts/src/index.ts';
import type { createFactory } from '../factory.ts';
import { ApiDocs, tryRequest, type TryRequest } from '../preview/api-docs.ts';
import { NO_PREVIEW, type ProductPreview } from '../preview/product-preview.ts';
import { checkPreviewSwitch, servePreviewMain } from '../preview/preview-switch.ts';
import {
  ASSET_TYPES,
  MAX_ASSET_BYTES,
  findWorkspaceImage,
  type BrandAssets,
} from '../project/assets.ts';
import { formatAnalyticsCsv } from '../reports/lab-analytics.ts';
import { HttpStatus } from './http-status.ts';

type Factory = ReturnType<typeof createFactory>;

/**
 * An image of the brand served from the API's origin (S-5): an SVG opened directly would run as a
 * page of this origin, so the response is a sandboxed document that runs nothing and loads nothing;
 * inside an <img> of the console the headers change nothing.
 */
const IMAGE_HEADERS: Readonly<Record<string, string>> = {
  'cache-control': 'no-store',
  'content-security-policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
  'x-content-type-options': 'nosniff',
};

function sendImage(reply: FastifyReply, file: { data: Buffer; type: string }): FastifyReply {
  return reply.headers({ ...IMAGE_HEADERS, 'content-type': file.type }).send(file.data);
}

const DECISIONS: readonly HumanDecisionKind[] = [
  HumanDecisionKind.Approve,
  HumanDecisionKind.Correct,
  HumanDecisionKind.Stop,
  HumanDecisionKind.Resume,
  HumanDecisionKind.Comment,
  HumanDecisionKind.Reopen,
  HumanDecisionKind.Skip,
  HumanDecisionKind.Accept,
];
const PREVIEW_SERVICES: readonly PreviewServiceName[] = [
  PreviewServiceName.Backend,
  PreviewServiceName.Frontend,
];
const HEARTBEAT_MS = 15_000;
/** Events read from the store at once. */
const EVENT_PAGE = 100_000;

/** The services a preview command applies to: one named in the body, or both. */
function readPreviewServices(body: unknown): readonly PreviewServiceName[] {
  const service = (body as { service?: unknown } | null)?.service;
  if (service === undefined) return PREVIEW_SERVICES;
  if (!PREVIEW_SERVICES.includes(service as PreviewServiceName))
    throw new Error(`service must be one of ${PREVIEW_SERVICES.join(', ')}`);
  return [service as PreviewServiceName];
}

/** A screen design's mockups get their address in the running Product preview: the card opens them live. */
function addMockupUrls(view: ApprovalView, preview: ProductPreview | null): ApprovalView {
  if (!view.mockups || !preview) return view;
  const site = `${preview.urls.baseUrl}/`;
  return {
    ...view,
    mockups: view.mockups.map(mockup => ({ ...mockup, url: new URL(mockup.path, site).href })),
  };
}

export interface ServerExtras {
  readonly preview?: ProductPreview | null;
  readonly assets?: BrandAssets | null;
  /** The owner's photos of the home page's cards. */
  readonly cards?: BrandAssets | null;
  /** The product repository (main), for images on approval cards. */
  readonly workspaceRoot?: string | null;
}

export function buildServer(
  getFactory: () => Factory,
  reset: () => void,
  extras: ServerExtras = {}
): FastifyInstance {
  const app = Fastify({ logger: false });
  const preview = extras.preview ?? null;
  const docs = extras.workspaceRoot ? new ApiDocs(extras.workspaceRoot) : null;
  // Brand assets arrive as raw image bytes.
  app.addContentTypeParser(
    [
      ...new Set(Object.values(ASSET_TYPES)),
      'image/vnd.microsoft.icon',
      'application/octet-stream',
    ],
    { parseAs: 'buffer', bodyLimit: MAX_ASSET_BYTES },
    (_req, body, done) => done(null, body)
  );

  app.setErrorHandler((error, _req, reply) => {
    const message = error instanceof Error ? error.message : String(error);
    const status = /unknown task|unknown project|unknown experiment/.test(message)
      ? HttpStatus.NotFound
      : HttpStatus.BadRequest;
    void reply.status(status).send({ message });
  });

  app.get('/api/snapshot', async () => getFactory().orchestrator.buildSnapshot());

  app.get<{ Params: { id: string } }>('/api/tasks/:id', async req => {
    const factory = getFactory();
    const task = factory.store.findTask(req.params.id);
    if (!task) throw new Error(`unknown task ${req.params.id}`);
    return {
      task,
      runs: factory.store.listRuns().filter(run => run.taskId === task.id),
      events: factory.store
        .listEventsAfter(0, EVENT_PAGE)
        .filter(event => event.taskId === task.id),
      approval:
        task.state === TaskState.Waiting
          ? addMockupUrls(factory.orchestrator.describeApproval(task.id), preview)
          : null,
      report: factory.orchestrator.describeReport(task.id),
      bugs: factory.orchestrator.describeBugs(task.id),
      recipients: factory.orchestrator.listRecipients(task.id),
    };
  });

  /** The product's use cases and rules, each with the tasks that name or cite it (24.11). */
  app.get('/api/docs', async () => getFactory().orchestrator.describeDocs());

  /** The task's change as a merge request shows it, the QA tests apart (24.11). */
  app.get<{ Params: { id: string } }>('/api/tasks/:id/diff', async req =>
    getFactory().orchestrator.describeDiff(req.params.id)
  );

  /** What the person decides at a WAITING task: summary, facts, open questions (approval card). */
  app.get<{ Params: { id: string } }>('/api/tasks/:id/approval', async req =>
    addMockupUrls(getFactory().orchestrator.describeApproval(req.params.id), preview)
  );

  /** Approval cards of every task that waits for a person. */
  app.get('/api/approvals', async () => {
    const factory = getFactory();
    return factory.store
      .listTasks(factory.orchestrator.projectId)
      .filter(task => task.state === TaskState.Waiting)
      .map(task => addMockupUrls(factory.orchestrator.describeApproval(task.id), preview));
  });

  /** The decision log: every answer of the product owner. */
  app.get('/api/decisions', async () => getFactory().store.listDecisions());

  /** An image of the product repository (logo, favicon) for an approval card. */
  app.get<{ Querystring: { path?: string } }>('/api/workspace/file', async (req, reply) => {
    const file = findWorkspaceImage(extras.workspaceRoot ?? null, req.query.path ?? '');
    if (!file)
      return reply
        .status(HttpStatus.NotFound)
        .send({ message: 'no such image in the product repository' });
    return sendImage(reply, file);
  });

  /** Brand assets the product owner provides (logo, favicon, photos). */
  app.get('/api/project/assets', async () => extras.assets?.list() ?? []);
  app.get<{ Params: { name: string } }>('/api/project/assets/:name', async (req, reply) => {
    const file = extras.assets?.findFile(req.params.name);
    if (!file) return reply.status(HttpStatus.NotFound).send({ message: 'no such asset' });
    return sendImage(reply, file);
  });
  app.put<{ Params: { name: string }; Body: Buffer }>('/api/project/assets/:name', async req => {
    if (!extras.assets) throw new Error('brand assets need a project');
    if (!Buffer.isBuffer(req.body))
      throw new Error('send the file as the raw request body with its image content type');
    return extras.assets.save(req.params.name, req.body);
  });

  app.get('/api/project/cards', async () => extras.cards?.list() ?? []);
  app.put<{ Params: { name: string }; Body: Buffer }>('/api/project/cards/:name', async req => {
    if (!extras.cards) throw new Error('card photos need a project');
    if (!Buffer.isBuffer(req.body))
      throw new Error('send the file as the raw request body with its image content type');
    return extras.cards.save(req.params.name, req.body);
  });

  /** Approved artifact versions in approval order (thesis 3.4: ArtifactVersion). */
  app.get('/api/artifacts', async () => getFactory().store.listArtifacts());

  app.get<{ Querystring: { after?: string } }>('/api/events', async req =>
    getFactory().store.listEventsAfter(Number(req.query.after ?? 0))
  );

  app.get<{ Querystring: { after?: string } }>('/api/events/stream', (req, reply) => {
    const factory = getFactory();
    const after = Number(req.headers['last-event-id'] ?? req.query.after ?? 0);
    reply.hijack();
    const res = reply.raw;
    res.writeHead(HttpStatus.Ok, {
      'content-type': 'text/event-stream',
      // no-transform keeps compression middleware (dev proxy, CDN) from buffering the stream.
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    // Open the stream immediately, even when there is nothing to replay yet.
    res.write('retry: 2000\n: connected\n\n');
    const send = (event: { seq: number }) =>
      res.write(`id: ${event.seq}\nevent: factory\ndata: ${JSON.stringify(event)}\n\n`);
    for (const event of factory.store.listEventsAfter(after, EVENT_PAGE)) send(event);
    const unsubscribe = factory.bus.subscribe(send);
    const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), HEARTBEAT_MS);
    req.raw.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  app.post('/api/factory/start', async () => {
    if (getFactory().orchestrator.mode === FactoryMode.Auto) await servePreviewMain(preview);
    getFactory().orchestrator.start();
    return getFactory().orchestrator.buildSnapshot().project;
  });

  app.post('/api/factory/pause', async () => {
    getFactory().orchestrator.pause();
    return getFactory().orchestrator.buildSnapshot().project;
  });

  /** Auto: the Factory starts ready tasks itself; Manual: a person starts agents in the Agent lab. */
  app.post<{ Body: { mode: FactoryMode } }>('/api/factory/mode', async req => {
    const mode = getFactory().orchestrator.setMode(req.body?.mode);
    if (mode === FactoryMode.Auto) await servePreviewMain(preview);
    return getFactory().orchestrator.buildSnapshot().project;
  });

  // --- Agent lab: one agent on one task at a time, started by a person (run-5) ---
  app.get('/api/lab', async () => getFactory().orchestrator.describeLab());

  /** What every run of the lab did and cost, and each agent's averages (JSON, or CSV per run). */
  app.get('/api/lab/analytics', async () => getFactory().orchestrator.describeLabAnalytics());
  app.get('/api/lab/analytics.csv', async (_req, reply) =>
    reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', 'attachment; filename="agent-lab-runs.csv"')
      .send(formatAnalyticsCsv(getFactory().orchestrator.describeLabAnalytics().runs))
  );

  app.post<{ Body: NewLabExperimentRequest }>('/api/lab/experiments', async req =>
    getFactory().orchestrator.createExperiment(req.body ?? {})
  );

  /** The product analyst's drafted task (Task brief) runs as an experiment of its own. */
  app.post<{ Params: { id: string }; Body: AdoptDraftRequest }>(
    '/api/lab/experiments/:id/adopt',
    async req =>
      getFactory().orchestrator.adoptLabDraft(req.params.id, req.body ?? ({} as AdoptDraftRequest))
  );

  app.post<{ Params: { id: string }; Body: LabStepRequest }>(
    '/api/lab/experiments/:id/steps',
    async req =>
      getFactory().orchestrator.startLabStep(req.params.id, req.body ?? ({} as LabStepRequest))
  );

  /** The prompt the next agent would get (POST: it names the agent), and what a step's agent got. */
  app.post<{ Params: { id: string }; Body: LabStepRequest }>(
    '/api/lab/experiments/:id/prompt',
    async req =>
      getFactory().orchestrator.previewLabStep(req.params.id, req.body ?? ({} as LabStepRequest))
  );
  app.get<{ Params: { runId: string } }>('/api/lab/runs/:runId/prompt', async req => ({
    prompt: getFactory().orchestrator.readLabPrompt(req.params.runId),
  }));

  /** The owner judges a review finding incorrect: a test case of its reviewer. */
  app.post<{ Params: { runId: string; index: string }; Body: IncorrectFindingRequest }>(
    '/api/lab/runs/:runId/findings/:index/incorrect',
    async req =>
      getFactory().orchestrator.markFindingIncorrect(req.params.runId, {
        index: Number(req.params.index),
        request: req.body ?? ({} as IncorrectFindingRequest),
      })
  );

  /** What an experiment's executors built: the branch's files against main, a file's diff. */
  app.get<{ Params: { id: string } }>('/api/lab/experiments/:id/code', async req =>
    getFactory().orchestrator.describeLabCode(req.params.id)
  );
  app.get<{ Params: { id: string }; Querystring: { path?: string } }>(
    '/api/lab/experiments/:id/diff',
    async req => getFactory().orchestrator.readLabDiff(req.params.id, req.query.path ?? '')
  );

  /** The Product preview serves an experiment's worktree (Manual, no run in progress), or main again. */
  app.post<{ Params: { id: string } }>('/api/lab/experiments/:id/preview', async req => {
    if (!preview) throw new Error('no product repository: the preview needs a real provider');
    const orchestrator = getFactory().orchestrator;
    checkPreviewSwitch(orchestrator.mode, orchestrator.activeRunCount);
    const root = orchestrator.locateLabWorktree(req.params.id);
    if (!root) throw new Error(`${req.params.id} has no worktree yet: run an agent on it first`);
    await preview.serve({
      root,
      name: req.params.id,
      mocks: orchestrator.isLabTestMode(req.params.id),
    });
    return preview.describeStatus();
  });
  app.post('/api/preview/serve-main', async () => {
    if (!preview) throw new Error('no product repository: the preview needs a real provider');
    await preview.serve(null);
    return preview.describeStatus();
  });

  app.post<{ Params: { id: string } }>('/api/lab/experiments/:id/stop', async req =>
    getFactory().orchestrator.stopLabStep(req.params.id)
  );

  /** Deletes an old experiment; the preview leaves it first, so its worktree can go. */
  app.delete<{ Params: { id: string } }>('/api/lab/experiments/:id', async req => {
    if (preview?.describeStatus().servedFrom === req.params.id) await preview.serve(null);
    getFactory().orchestrator.deleteLabExperiment(req.params.id);
    return getFactory().orchestrator.describeLab();
  });

  app.post('/api/factory/reset', async () => {
    reset();
    return getFactory().orchestrator.buildSnapshot().project;
  });

  app.post<{ Params: { id: string }; Body: HumanDecisionRequest }>(
    '/api/tasks/:id/decisions',
    async req => {
      const body = req.body ?? ({} as HumanDecisionRequest);
      if (!DECISIONS.includes(body.kind))
        throw new Error(`kind must be one of ${DECISIONS.join(', ')}`);
      if (['correct', 'comment', 'reopen'].includes(body.kind) && !body.comment?.trim())
        throw new Error(`${body.kind} needs a comment`);
      // Idempotency-Key (or body.commandId): a retried request does not decide twice (thesis 3.5.1).
      const header = req.headers['idempotency-key'];
      const commandId = body.commandId ?? (typeof header === 'string' ? header : undefined);
      return getFactory().orchestrator.decide(req.params.id, {
        ...body,
        ...(commandId ? { commandId } : {}),
      });
    }
  );

  // --- the brand card: variants of one item, drawn while the brand waits (run-8 BUG-38) ---
  app.post<{ Params: { id: string }; Body: BrandVariantsRequest }>(
    '/api/tasks/:id/brand/variants',
    async req =>
      getFactory().orchestrator.requestBrandVariants(
        req.params.id,
        req.body ?? ({} as BrandVariantsRequest)
      )
  );

  app.post<{ Params: { id: string }; Body: BrandVariantChoice }>(
    '/api/tasks/:id/brand/variants/choice',
    async req => {
      const { orchestrator } = getFactory();
      orchestrator.chooseBrandVariant(req.params.id, req.body ?? ({} as BrandVariantChoice));
      return orchestrator.describeApproval(req.params.id);
    }
  );

  // --- tasks a person adds or reorders (thesis 2.4.2: the same cycle as backlog tasks) ---
  app.get('/api/task-kinds', async () => {
    const factory = getFactory();
    // Every agent that takes tasks; reviewers judge a run of a task and are asked through that task (reopen it).
    const roles = (Object.keys(factory.quality) as AgentRole[]).filter(
      role => !REVIEWER_ROLES.includes(role)
    );
    return Object.fromEntries(roles.map(role => [role, factory.orchestrator.listKinds(role)]));
  });

  app.post<{ Body: NewTaskRequest }>('/api/tasks', async req =>
    getFactory().orchestrator.createTask(req.body ?? ({} as NewTaskRequest))
  );

  app.post<{ Params: { id: string }; Body: { priority: TaskPriority } }>(
    '/api/tasks/:id/priority',
    async req => getFactory().orchestrator.setPriority(req.params.id, req.body?.priority)
  );

  // --- the product under construction, running (dev servers of the product repository) ---
  app.post<{ Params: { id: string }; Body: { effort: Effort | null } }>(
    '/api/tasks/:id/effort',
    async req => getFactory().orchestrator.setEffort(req.params.id, req.body?.effort ?? null)
  );

  app.get('/api/preview', async () => preview?.describeStatus() ?? NO_PREVIEW);

  // --- API docs of the product: its contract and requests to its running backend (case 28) ---
  app.get('/api/contract', async () => ({
    ...(docs?.readContract() ?? {
      available: false,
      contract: null,
      file: 'contracts/openapi.yaml',
      reason: 'no product repository: the API docs need FACTORY_PROVIDER=api or subscription',
    }),
    backend: preview?.describeService(PreviewServiceName.Backend) ?? null,
  }));

  app.post<{ Body: TryRequest }>('/api/contract/try', async req => {
    if (!preview) throw new Error('no product repository: requests need the Product preview');
    const backend = preview.describeService(PreviewServiceName.Backend);
    if (backend.state !== PreviewServiceState.Running)
      throw new Error(`the backend is ${backend.state}: start it in Product preview first`);
    return tryRequest(backend.url, req.body);
  });

  for (const action of PREVIEW_ACTIONS)
    app.post(`/api/preview/${action}`, async req => {
      if (!preview)
        throw new Error(
          'no product repository: the preview runs with FACTORY_PROVIDER=api or subscription'
        );
      const services = readPreviewServices(req.body);
      // Starting waits for migrations, not for the first build: the status shows the rest.
      await preview[action](services);
      return preview.describeStatus();
    });

  return app;
}
