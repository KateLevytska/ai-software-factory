// Integrations of the Factory with the tools a team already uses (thesis 4: the product's
// practical value): e-mail on the events a person must act on, Jira as a source of tasks,
// Figma frames as the designer's references. Each is an add-on module that only listens to
// the event bus and calls the public orchestrator API; the core knows nothing about them.
// Settings come, in this order, from factory/projects/<project>/integrations.yaml, the
// environment (secrets), and what the person saved on the console's Integrations page
// (integrations/settings.json beside the project's state, never in the repository).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseYaml, type YamlValue } from '../quality/yaml-lite.ts';

export interface EmailSettings {
  readonly enabled: boolean;
  readonly from: string;
  readonly to: readonly string[];
  /** Task states a person is told about (DONE, FAILED, BLOCKED, WAITING by default). */
  readonly states: readonly string[];
  /** The person's own mail account (Gmail: smtp.gmail.com, 587, an app password); else Resend, else the log. */
  readonly smtpHost: string;
  readonly smtpPort: number;
  readonly smtpUser: string;
}
export interface JiraSettings {
  readonly enabled: boolean;
  /** https://<site>.atlassian.net */
  readonly site: string;
  readonly projectKey: string;
  /** Default JQL of an import, e.g. `project = HB AND status = "To Do"`. */
  readonly jql: string;
  readonly defaultRole: string;
  readonly defaultKind: string;
  /** Labels `factory-role:<role>` and `factory-kind:<kind>` on an issue override the defaults. */
  readonly labelPrefix: string;
  /** Write a comment on the issue when it is imported and when its task is done. */
  readonly writeBack: boolean;
}
export interface TelegramSettings {
  readonly enabled: boolean;
  /** The chat the bot writes to; chosen on the console from the chats that wrote to the bot. */
  readonly chatId: string;
}
export interface FigmaSettings {
  readonly enabled: boolean;
  /** Scale of the exported PNG (1–4). */
  readonly scale: number;
}
export interface IntegrationSecrets {
  readonly resendApiKey: string | null;
  readonly smtpPassword: string | null;
  readonly telegramBotToken: string | null;
  readonly jiraEmail: string | null;
  readonly jiraApiToken: string | null;
  readonly figmaToken: string | null;
}
export interface IntegrationSettings {
  readonly email: EmailSettings;
  readonly jira: JiraSettings;
  readonly figma: FigmaSettings;
  readonly telegram: TelegramSettings;
  readonly secrets: IntegrationSecrets;
}
/** What the console sends: any part, any field; an empty secret keeps the stored one. */
export interface IntegrationSettingsPatch {
  readonly email?: Partial<EmailSettings>;
  readonly jira?: Partial<JiraSettings>;
  readonly figma?: Partial<FigmaSettings>;
  readonly telegram?: Partial<TelegramSettings>;
  readonly secrets?: Partial<IntegrationSecrets>;
}
/** The settings as the console shows them: secrets only as set or not. */
export interface IntegrationSettingsView {
  readonly email: EmailSettings;
  readonly jira: JiraSettings;
  readonly figma: FigmaSettings;
  readonly telegram: TelegramSettings;
  readonly secrets: Readonly<Record<keyof IntegrationSecrets, boolean>>;
}

const YAML_FILE = 'integrations.yaml';
const STORE_FILE = 'settings.json';
const DEFAULT_STATES = ['DONE', 'FAILED', 'BLOCKED', 'WAITING'];
const DEFAULT_SCALE = 2;
const DEFAULT_SMTP_PORT = 587;
const JSON_INDENT = 2;
/** The saved file holds tokens: readable by the owner only. */
const OWNER_ONLY = 0o600;
const OWNER_ONLY_DIR = 0o700;
const SECRET_VARIABLES: Readonly<Record<keyof IntegrationSecrets, string>> = {
  resendApiKey: 'RESEND_API_KEY',
  smtpPassword: 'SMTP_PASSWORD',
  telegramBotToken: 'TELEGRAM_BOT_TOKEN',
  jiraEmail: 'JIRA_EMAIL',
  jiraApiToken: 'JIRA_API_TOKEN',
  figmaToken: 'FIGMA_TOKEN',
};

type YamlMap = Record<string, YamlValue>;
const asMap = (value: YamlValue | undefined): YamlMap =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as YamlMap) : {};
const asList = (value: YamlValue | undefined, fallback: readonly string[]): readonly string[] =>
  Array.isArray(value) ? value.map(String) : fallback;
const asText = (value: YamlValue | undefined, fallback = ''): string =>
  value === undefined || value === null ? fallback : String(value);
const asFlag = (value: YamlValue | undefined): boolean => value === true || value === 'true';

function readYaml(factoryRoot: string, project: string): Omit<IntegrationSettings, 'secrets'> {
  const file = join(factoryRoot, 'factory', 'projects', project, YAML_FILE);
  const doc = existsSync(file) ? asMap(parseYaml(readFileSync(file, 'utf8'))) : {};
  const email = asMap(doc['email']);
  const jira = asMap(doc['jira']);
  const figma = asMap(doc['figma']);
  const telegram = asMap(doc['telegram']);
  const projectKey = asText(jira['projectKey']);
  return {
    email: {
      enabled: asFlag(email['enabled']),
      from: asText(email['from'], 'factory@example.com'),
      to: asList(email['to'], []),
      states: asList(email['states'], DEFAULT_STATES),
      smtpHost: asText(email['smtpHost']),
      smtpPort: Number(email['smtpPort'] ?? DEFAULT_SMTP_PORT) || DEFAULT_SMTP_PORT,
      smtpUser: asText(email['smtpUser']),
    },
    jira: {
      enabled: asFlag(jira['enabled']),
      site: asText(jira['site']).replace(/\/+$/, ''),
      projectKey,
      jql: asText(jira['jql'], `project = ${projectKey} AND statusCategory != Done ORDER BY rank`),
      defaultRole: asText(jira['defaultRole'], 'frontend-agent'),
      defaultKind: asText(jira['defaultKind'], 'new-routed-screen'),
      labelPrefix: asText(jira['labelPrefix'], 'factory-'),
      writeBack: asFlag(jira['writeBack']),
    },
    figma: {
      enabled: asFlag(figma['enabled']),
      scale: Number(figma['scale'] ?? DEFAULT_SCALE) || DEFAULT_SCALE,
    },
    telegram: { enabled: asFlag(telegram['enabled']), chatId: asText(telegram['chatId']) },
  };
}

function readEnvironment(env: NodeJS.ProcessEnv): IntegrationSecrets {
  const read = (name: string): string | null => env[name]?.trim() || null;
  return {
    resendApiKey: read(SECRET_VARIABLES.resendApiKey),
    smtpPassword: read(SECRET_VARIABLES.smtpPassword),
    telegramBotToken: read(SECRET_VARIABLES.telegramBotToken),
    jiraEmail: read(SECRET_VARIABLES.jiraEmail),
    jiraApiToken: read(SECRET_VARIABLES.jiraApiToken),
    figmaToken: read(SECRET_VARIABLES.figmaToken),
  };
}

/** Without secrets: `null` stands for "keep the stored one", so a saved secret is never an empty string. */
const mergeSecrets = (base: IntegrationSecrets, patch: Partial<IntegrationSecrets> = {}): IntegrationSecrets => ({
  resendApiKey: patch.resendApiKey || base.resendApiKey,
  smtpPassword: patch.smtpPassword || base.smtpPassword,
  telegramBotToken: patch.telegramBotToken || base.telegramBotToken,
  jiraEmail: patch.jiraEmail || base.jiraEmail,
  jiraApiToken: patch.jiraApiToken || base.jiraApiToken,
  figmaToken: patch.figmaToken || base.figmaToken,
});

export function mergeSettings(base: IntegrationSettings, patch: IntegrationSettingsPatch): IntegrationSettings {
  return {
    email: { ...base.email, ...patch.email },
    jira: { ...base.jira, ...patch.jira, site: (patch.jira?.site ?? base.jira.site).replace(/\/+$/, '') },
    figma: { ...base.figma, ...patch.figma },
    telegram: { ...base.telegram, ...patch.telegram },
    secrets: mergeSecrets(base.secrets, patch.secrets),
  };
}

export function viewSettings(settings: IntegrationSettings): IntegrationSettingsView {
  const { secrets, ...rest } = settings;
  return {
    ...rest,
    secrets: {
      resendApiKey: secrets.resendApiKey !== null,
      smtpPassword: secrets.smtpPassword !== null,
      telegramBotToken: secrets.telegramBotToken !== null,
      jiraEmail: secrets.jiraEmail !== null,
      jiraApiToken: secrets.jiraApiToken !== null,
      figmaToken: secrets.figmaToken !== null,
    },
  };
}

/** Where the project keeps the integrations' state (imported issues, frames, saved settings). */
export const integrationsDir = (factoryRoot: string, project: string): string =>
  join(factoryRoot, 'factory', 'projects', project, 'integrations');

export class IntegrationSettingsStore {
  private readonly file: string;
  private readonly defaults: IntegrationSettings;

  constructor(factoryRoot: string, project: string, env: NodeJS.ProcessEnv = process.env) {
    this.file = join(integrationsDir(factoryRoot, project), STORE_FILE);
    this.defaults = { ...readYaml(factoryRoot, project), secrets: readEnvironment(env) };
  }

  /** yaml + environment, with what the person saved on top. */
  read(): IntegrationSettings {
    if (!existsSync(this.file)) return this.defaults;
    const saved = JSON.parse(readFileSync(this.file, 'utf8')) as IntegrationSettingsPatch;
    return mergeSettings(this.defaults, saved);
  }

  save(patch: IntegrationSettingsPatch): IntegrationSettings {
    const next = mergeSettings(this.read(), patch);
    mkdirSync(dirname(this.file), { recursive: true, mode: OWNER_ONLY_DIR });
    writeFileSync(this.file, `${JSON.stringify(next, null, JSON_INDENT)}\n`, { mode: OWNER_ONLY });
    return next;
  }
}
