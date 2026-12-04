// The add-on modules in one place: built from the project's settings, attached to the event
// bus of the current Factory (re-attached after a reset, rebuilt after the person saves new
// settings on the console), and exposed under /api/integrations. Nothing here is required
// for a run: a missing secret only shows as "not configured" in the status.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { RepositoryMode, type NewTaskRequest, type Task } from '../../../../packages/contracts/src/index.ts';
import { HttpStatus } from '../api/http-status.ts';
import type { Factory } from '../composition/factory-builder.ts';
import type { PullRequestHost } from '../runtime/pull-requests.ts';
import {
  IntegrationSettingsStore,
  integrationsDir,
  viewSettings,
  type IntegrationSettings,
  type IntegrationSettingsPatch,
  type IntegrationSettingsView,
} from './config.ts';
import { EmailNotifier, LogTransport, ResendTransport, type Mail, type MailTransport } from './email/email-notifier.ts';
import { renderHtml, renderText, type MessageView } from './email/email-template.ts';
import { SmtpTransport } from './email/smtp-transport.ts';
import { JiraClient } from './jira/jira-client.ts';
import { JiraImport } from './jira/jira-import.ts';
import { FigmaFrames, type FrameSummary } from './figma/figma-frames.ts';
import { GitHubRemote } from './repository/github-remote.ts';
import { TelegramNotifier } from './telegram/telegram-notifier.ts';

const FIGMA_PREFIX = '/api/integrations/figma/frames';
const TEST_VIEW: MessageView = { title: 'Test message', verb: 'the Factory can reach you here', role: null, state: null, why: null, consoleUrl: null };

export interface IntegrationsOptions {
  readonly factoryRoot: string;
  readonly project: string;
  readonly pullRequests?: PullRequestHost | null;
  /** The product repository, whose origin the console can set. */
  readonly workspaceRoot?: string | null;
  /** Link put into e-mails. */
  readonly consoleUrl?: string | null;
}
interface Modules {
  readonly settings: IntegrationSettings;
  readonly email: EmailNotifier;
  readonly jira: JiraImport;
  readonly figma: FigmaFrames;
  readonly telegram: TelegramNotifier;
}
interface FrameTaskRequest extends NewTaskRequest {
  readonly figmaUrl: string;
}

/** The console's test button: the same template as a real message. */
const testMail = (consoleUrl: string | null): Mail => {
  const view = { ...TEST_VIEW, consoleUrl };
  return { subject: '[Factory] test message', text: renderText(view), html: renderHtml(view) };
};

export class Integrations {
  private readonly getFactory: () => Factory;
  private readonly options: IntegrationsOptions;
  private readonly store: IntegrationSettingsStore;
  private readonly dir: string;
  private readonly remote: GitHubRemote;
  private modules: Modules;

  constructor(getFactory: () => Factory, options: IntegrationsOptions) {
    this.getFactory = getFactory;
    this.options = options;
    this.dir = integrationsDir(options.factoryRoot, options.project);
    this.store = new IntegrationSettingsStore(options.factoryRoot, options.project);
    this.remote = new GitHubRemote(options.workspaceRoot ?? null);
    this.modules = this.build(this.store.read());
  }

  get email(): EmailNotifier {
    return this.modules.email;
  }
  get jira(): JiraImport {
    return this.modules.jira;
  }
  get figma(): FigmaFrames {
    return this.modules.figma;
  }
  get telegram(): TelegramNotifier {
    return this.modules.telegram;
  }

  /** Call once at start and after every Factory reset. */
  attach(): void {
    const bus = this.getFactory().bus;
    this.modules.email.attach(bus);
    this.modules.jira.attach(bus);
    this.modules.telegram.attach(bus);
  }

  async describe(): Promise<Record<string, unknown>> {
    const pr = this.options.pullRequests ?? null;
    return {
      repository: await this.remote.status({ enabled: pr?.mode === RepositoryMode.Github, mode: pr?.mode ?? 'none', url: pr?.url ?? null }),
      email: this.modules.email.status(),
      jira: this.modules.jira.status(),
      figma: this.modules.figma.status(),
      telegram: this.modules.telegram.status(),
    };
  }

  settings(): IntegrationSettingsView {
    return viewSettings(this.modules.settings);
  }

  /** New settings from the console: saved, and the modules rebuilt on them. */
  configure(patch: IntegrationSettingsPatch): IntegrationSettingsView {
    const next = this.store.save(patch);
    this.modules.email.detach();
    this.modules.jira.detach();
    this.modules.telegram.detach();
    this.modules = this.build(next);
    this.attach();
    return this.settings();
  }

  /** A task that carries a Figma frame as its design reference. */
  async createTaskWithFrame(request: NewTaskRequest, frameUrl: string): Promise<{ task: Task; frame: FrameSummary }> {
    const frame = await this.modules.figma.fetchFrame(frameUrl);
    const description = `${request.description ?? ''}\n\n${FigmaFrames.describe(frame)}`.trim();
    const task = this.getFactory().orchestrator.createTask({ ...request, description });
    return { task, frame };
  }

  routes(): (app: FastifyInstance) => Promise<void> {
    return async app => {
      app.get('/api/integrations', async () => this.describe());
      app.get('/api/integrations/settings', async () => this.settings());
      app.put<{ Body: IntegrationSettingsPatch }>('/api/integrations/settings', async req => this.configure(req.body ?? {}));
      app.put<{ Body: { remote: string } }>('/api/integrations/repository', async req => ({
        origin: await this.remote.setOrigin(req.body?.remote ?? ''),
      }));
      app.post<{ Body: { to?: string } }>('/api/integrations/email/test', async req => {
        const to = req.body?.to ? [req.body.to] : this.modules.settings.email.to;
        await this.modules.email.sendTest(testMail(this.options.consoleUrl ?? null), to);
        return { sent: to };
      });
      app.get('/api/integrations/telegram/chats', async () => this.modules.telegram.listChats());
      app.post<{ Body: { chatId?: string } }>('/api/integrations/telegram/test', async req => {
        await this.modules.telegram.send(testMail(this.options.consoleUrl ?? null), req.body?.chatId || undefined);
        return { sent: req.body?.chatId || this.modules.settings.telegram.chatId };
      });
      app.get<{ Querystring: { jql?: string } }>('/api/integrations/jira/preview', async req =>
        this.modules.jira.preview(req.query.jql || undefined)
      );
      app.post<{ Body: { jql?: string; keys?: string[] } }>('/api/integrations/jira/import', async req =>
        this.modules.jira.import(req.body?.jql || undefined, req.body?.keys ?? [])
      );
      app.get(FIGMA_PREFIX, async () => this.modules.figma.list());
      app.post<{ Body: { url: string } }>(FIGMA_PREFIX, async req => this.modules.figma.fetchFrame(req.body?.url ?? ''));
      app.get<{ Params: { file: string } }>(`${FIGMA_PREFIX}/:file`, async (req, reply) => {
        const path = this.modules.figma.file(req.params.file.replace(/\.png$/, ''));
        if (!path) return reply.status(HttpStatus.NotFound).send({ message: 'unknown frame' });
        return reply.type('image/png').send(await readFile(path));
      });
      app.post<{ Body: FrameTaskRequest }>('/api/integrations/figma/tasks', async req => {
        const { figmaUrl, ...request } = req.body;
        return this.createTaskWithFrame(request, figmaUrl);
      });
    };
  }

  /** The person's SMTP account first, then Resend, then the log file. */
  private mailTransport(settings: IntegrationSettings): MailTransport {
    const { email, secrets } = settings;
    if (email.smtpHost && email.smtpUser && secrets.smtpPassword) {
      return new SmtpTransport({ host: email.smtpHost, port: email.smtpPort, user: email.smtpUser, password: secrets.smtpPassword });
    }
    if (secrets.resendApiKey) return new ResendTransport(secrets.resendApiKey);
    return new LogTransport(join(this.dir, 'email.log'));
  }

  private build(settings: IntegrationSettings): Modules {
    const { secrets } = settings;
    const transport = this.mailTransport(settings);
    const email = new EmailNotifier({ settings: settings.email, transport, store: this.getFactory().store, consoleUrl: this.options.consoleUrl ?? null });
    const client =
      settings.jira.site && secrets.jiraEmail && secrets.jiraApiToken
        ? new JiraClient({ site: settings.jira.site, email: secrets.jiraEmail, token: secrets.jiraApiToken })
        : null;
    const jira = new JiraImport({
      settings: settings.jira,
      client,
      mapFile: join(this.dir, 'jira-map.json'),
      backlog: {
        createTask: request => this.getFactory().orchestrator.createTask(request),
        findTask: id => this.getFactory().store.findTask(id),
      },
    });
    const figma = new FigmaFrames({ token: secrets.figmaToken, folder: join(this.dir, 'figma'), scale: settings.figma.scale, servedPrefix: FIGMA_PREFIX });
    const telegram = new TelegramNotifier({ settings: settings.telegram, token: secrets.telegramBotToken, composer: email });
    return { settings, email, jira, figma, telegram };
  }
}
