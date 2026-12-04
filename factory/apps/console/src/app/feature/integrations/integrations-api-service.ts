import { Service, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { environment } from '@env/environment';
import type {
  FigmaFrame,
  IntegrationSettingsView,
  IntegrationsStatus,
  JiraImportResult,
  TelegramChat,
  JiraPreviewItem,
} from './models/integrations.models';

const ENDPOINTS = {
  status: '/integrations',
  settings: '/integrations/settings',
  repository: '/integrations/repository',
  emailTest: '/integrations/email/test',
  telegramChats: '/integrations/telegram/chats',
  telegramTest: '/integrations/telegram/test',
  jiraPreview: (jql: string) => `/integrations/jira/preview${jql ? `?jql=${encodeURIComponent(jql)}` : ''}`,
  jiraImport: '/integrations/jira/import',
  figmaFrames: '/integrations/figma/frames',
} as const;

/** The add-on integrations' API, apart from the Factory's own (FE-DATA-02). */
@Service()
export class IntegrationsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  createStatusResource(version: () => number) {
    return httpResource<IntegrationsStatus | null>(() => {
      version();
      return `${this.baseUrl}${ENDPOINTS.status}`;
    });
  }
  readSettings() {
    return this.http.get<IntegrationSettingsView>(`${this.baseUrl}${ENDPOINTS.settings}`);
  }
  saveSettings(patch: unknown) {
    return this.http.put<IntegrationSettingsView>(`${this.baseUrl}${ENDPOINTS.settings}`, patch);
  }
  setRepository(remote: string) {
    return this.http.put<{ origin: string }>(`${this.baseUrl}${ENDPOINTS.repository}`, { remote });
  }
  listTelegramChats() {
    return this.http.get<TelegramChat[]>(`${this.baseUrl}${ENDPOINTS.telegramChats}`);
  }
  sendTestTelegram() {
    return this.http.post<{ sent: string }>(`${this.baseUrl}${ENDPOINTS.telegramTest}`, {});
  }
  sendTestMail() {
    return this.http.post<{ sent: string[] }>(`${this.baseUrl}${ENDPOINTS.emailTest}`, {});
  }
  previewJira(jql: string) {
    return this.http.get<JiraPreviewItem[]>(`${this.baseUrl}${ENDPOINTS.jiraPreview(jql)}`);
  }
  importJira(jql: string, keys: readonly string[]) {
    return this.http.post<JiraImportResult>(`${this.baseUrl}${ENDPOINTS.jiraImport}`, { jql: jql || undefined, keys });
  }
  listFrames() {
    return this.http.get<FigmaFrame[]>(`${this.baseUrl}${ENDPOINTS.figmaFrames}`);
  }
  fetchFrame(url: string) {
    return this.http.post<FigmaFrame>(`${this.baseUrl}${ENDPOINTS.figmaFrames}`, { url });
  }
  /** Where a frame's picture is served (the orchestrator path, through the same base). */
  frameImageUrl(frame: FigmaFrame): string {
    return `${this.baseUrl}${frame.image.replace(/^\/api/, '')}`;
  }
}
