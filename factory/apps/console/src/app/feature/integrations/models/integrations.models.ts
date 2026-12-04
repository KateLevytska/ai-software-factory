/** What /api/integrations answers (apps/orchestrator/src/integrations). */
export interface IntegrationsStatus {
  readonly repository: {
    readonly enabled: boolean;
    readonly mode: string;
    readonly url: string | null;
    readonly origin: string | null;
    readonly cliSignedIn: boolean;
    readonly workspace: string | null;
    readonly note: string | null;
  };
  readonly email: { readonly enabled: boolean; readonly transport: string; readonly to: readonly string[]; readonly sent: number; readonly lastError: string | null };
  readonly jira: { readonly enabled: boolean; readonly site: string; readonly projectKey: string; readonly credentials: boolean; readonly imported: number; readonly lastError: string | null };
  readonly figma: { readonly enabled: boolean; readonly token: boolean; readonly frames: number; readonly lastError: string | null };
  /** Absent from an orchestrator older than the module. */
  readonly telegram?: { readonly enabled: boolean; readonly token: boolean; readonly chatId: string; readonly sent: number; readonly lastError: string | null };
}
export interface TelegramChat {
  readonly id: string;
  readonly title: string;
}
export interface JiraPreviewItem {
  readonly issue: { readonly key: string; readonly summary: string; readonly type: string; readonly status: string; readonly url: string; readonly labels: readonly string[] };
  readonly task: { readonly title: string; readonly role: string; readonly kind: string; readonly acceptanceCriteria: readonly string[] };
  readonly importedAs: string | null;
}
export interface JiraImportResult {
  readonly created: readonly { key: string; taskId: string }[];
  readonly skipped: readonly { key: string; taskId: string }[];
  readonly errors: readonly { key: string; message: string }[];
}
export interface FigmaFrame {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly texts: readonly string[];
  readonly colours: readonly string[];
  readonly fonts: readonly string[];
  readonly image: string;
  readonly ref: { readonly url: string };
}

/** What /api/integrations/settings answers and takes (secrets only as set or not in the answer). */
export interface IntegrationSettingsView {
  readonly email: {
    readonly enabled: boolean;
    readonly from: string;
    readonly to: readonly string[];
    readonly states: readonly string[];
    readonly smtpHost?: string;
    readonly smtpPort?: number;
    readonly smtpUser?: string;
  };
  readonly jira: { readonly enabled: boolean; readonly site: string; readonly projectKey: string; readonly jql: string; readonly defaultRole: string; readonly defaultKind: string; readonly labelPrefix: string; readonly writeBack: boolean };
  readonly figma: { readonly enabled: boolean; readonly scale: number };
  readonly telegram?: { readonly enabled: boolean; readonly chatId: string };
  readonly secrets: {
    readonly resendApiKey: boolean;
    readonly smtpPassword: boolean;
    readonly telegramBotToken?: boolean;
    readonly jiraEmail: boolean;
    readonly jiraApiToken: boolean;
    readonly figmaToken: boolean;
  };
}
export type SecretName = keyof IntegrationSettingsView['secrets'];
/** Fields of the settings form, flat; a blank secret keeps the saved one. */
export interface SettingsForm {
  emailEnabled: boolean;
  emailFrom: string;
  emailTo: string;
  resendApiKey: string;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPassword: string;
  jiraEnabled: boolean;
  jiraSite: string;
  jiraProjectKey: string;
  jiraJql: string;
  jiraDefaultRole: string;
  jiraDefaultKind: string;
  jiraWriteBack: boolean;
  jiraEmail: string;
  jiraApiToken: string;
  figmaToken: string;
  telegramEnabled: boolean;
  telegramChatId: string;
  telegramBotToken: string;
}
