import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { IntegrationsApiService } from './integrations-api-service';
import { INTEGRATIONS_TEXT, INTEGRATION_KEYS, type IntegrationKey } from './models/integrations.constants';
import type {
  FigmaFrame,
  IntegrationSettingsView,
  IntegrationsStatus,
  JiraImportResult,
  JiraPreviewItem,
  SecretName,
  SettingsForm,
  TelegramChat,
} from './models/integrations.models';

const DEFAULT_SMTP_PORT = 587;

const EMPTY_FORM: SettingsForm = {
  emailEnabled: false,
  emailFrom: '',
  emailTo: '',
  resendApiKey: '',
  smtpHost: '',
  smtpPort: '587',
  smtpUser: '',
  smtpPassword: '',
  jiraEnabled: false,
  jiraSite: '',
  jiraProjectKey: '',
  jiraJql: '',
  jiraDefaultRole: '',
  jiraDefaultKind: '',
  jiraWriteBack: false,
  jiraEmail: '',
  jiraApiToken: '',
  figmaToken: '',
  telegramEnabled: false,
  telegramChatId: '',
  telegramBotToken: '',
};

/** The saved settings as form fields; secrets start blank (a blank keeps the saved one). */
const toForm = (view: IntegrationSettingsView): SettingsForm => ({
  ...EMPTY_FORM,
  emailEnabled: view.email.enabled,
  emailFrom: view.email.from,
  emailTo: view.email.to.join(', '),
  smtpHost: view.email.smtpHost ?? '',
  smtpPort: String(view.email.smtpPort ?? DEFAULT_SMTP_PORT),
  smtpUser: view.email.smtpUser ?? '',
  jiraEnabled: view.jira.enabled,
  jiraSite: view.jira.site,
  jiraProjectKey: view.jira.projectKey,
  jiraJql: view.jira.jql,
  jiraDefaultRole: view.jira.defaultRole,
  jiraDefaultKind: view.jira.defaultKind,
  jiraWriteBack: view.jira.writeBack,
  telegramEnabled: view.telegram?.enabled ?? false,
  telegramChatId: view.telegram?.chatId ?? '',
});

/** The form as the patch the orchestrator takes. */
const toPatch = (form: SettingsForm) => ({
  email: {
    enabled: form.emailEnabled,
    from: form.emailFrom,
    to: form.emailTo.split(',').map(address => address.trim()).filter(Boolean),
    smtpHost: form.smtpHost.trim(),
    smtpPort: Number(form.smtpPort) || DEFAULT_SMTP_PORT,
    smtpUser: form.smtpUser.trim(),
  },
  jira: {
    enabled: form.jiraEnabled,
    site: form.jiraSite,
    projectKey: form.jiraProjectKey,
    jql: form.jiraJql,
    defaultRole: form.jiraDefaultRole,
    defaultKind: form.jiraDefaultKind,
    writeBack: form.jiraWriteBack,
  },
  telegram: { enabled: form.telegramEnabled, chatId: form.telegramChatId },
  secrets: {
    telegramBotToken: form.telegramBotToken,
    resendApiKey: form.resendApiKey,
    smtpPassword: form.smtpPassword,
    jiraEmail: form.jiraEmail,
    jiraApiToken: form.jiraApiToken,
    figmaToken: form.figmaToken,
  },
});

/** When each card counts as connected. */
const ENABLED: Readonly<Record<IntegrationKey, (status: Partial<IntegrationsStatus>) => boolean>> = {
  repository: status => !!status.repository && (status.repository.enabled || (!!status.repository.origin && status.repository.cliSignedIn)),
  email: status => !!status.email?.enabled,
  telegram: status => !!status.telegram && status.telegram.enabled && status.telegram.token && !!status.telegram.chatId,
  jira: status => !!status.jira && status.jira.enabled && status.jira.credentials,
  figma: status => !!status.figma?.token,
};

const describeError = (error: unknown): string =>
  (error as { error?: { message?: string }; message?: string })?.error?.message ??
  (error as { message?: string })?.message ??
  String(error);

/**
 * The add-on integrations (thesis 4, practical value): their state, a Jira import with a preview
 * of the tasks the issues become, and the Figma frames fetched as design references. The page
 * reads one status object and calls the integrations' own endpoints; nothing of the Factory's
 * cycle changes here.
 */
@Component({
  selector: 'fc-integrations-page',
  imports: [Button, Dialog, NgOptimizedImage],
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './integrations-page.html',
})
export class IntegrationsPage {
  private readonly api = inject(IntegrationsApiService);
  private readonly toast = inject(MessageService);
  protected readonly text = INTEGRATIONS_TEXT;
  protected readonly keys = INTEGRATION_KEYS;
  protected readonly status = this.api.createStatusResource(inject(FactoryStateService).version);

  protected readonly jql = signal('');
  protected readonly previewing = signal(false);
  protected readonly preview = signal<JiraPreviewItem[] | null>(null);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly importResult = signal<JiraImportResult | null>(null);

  protected readonly settings = signal<IntegrationSettingsView | null>(null);
  protected readonly form = signal<SettingsForm>(EMPTY_FORM);
  protected readonly saving = signal(false);
  /** The card whose settings dialog is open. */
  protected readonly editing = signal<IntegrationKey | null>(null);
  protected readonly dialogTitle = computed(() => {
    const key = this.editing();
    return key ? this.text.settings.titles[key] : '';
  });

  protected readonly chats = signal<TelegramChat[] | null>(null);
  protected readonly remote = signal('');
  protected readonly settingRemote = signal(false);

  protected readonly frameUrl = signal('');
  protected readonly fetching = signal(false);
  protected readonly frames = signal<FigmaFrame[]>([]);

  protected readonly importable = computed(() =>
    (this.preview() ?? []).filter(item => !item.importedAs && this.selected().has(item.issue.key))
  );

  constructor() {
    this.api.listFrames().subscribe({ next: frames => this.frames.set(frames), error: () => undefined });
    this.api.readSettings().subscribe({ next: view => this.adoptSettings(view), error: () => undefined });
  }

  protected secretState(name: SecretName): string {
    return this.settings()?.secrets[name] ? this.text.settings.kept : this.text.settings.missing;
  }

  protected setField<K extends keyof SettingsForm>(field: K, value: SettingsForm[K]): void {
    this.form.update(form => ({ ...form, [field]: value }));
  }

  protected openSettings(key: IntegrationKey): void {
    const view = this.settings();
    if (view) this.form.set(toForm(view));
    this.chats.set(null);
    this.editing.set(key);
  }

  protected closeSettings(): void {
    this.editing.set(null);
  }

  protected saveSettings(): void {
    this.saving.set(true);
    this.api.saveSettings(toPatch(this.form())).subscribe({
      next: view => {
        this.adoptSettings(view);
        this.saving.set(false);
        this.editing.set(null);
        this.status.reload();
        this.toast.add({ severity: 'success', summary: this.text.settings.saved });
      },
      error: error => {
        this.saving.set(false);
        this.toast.add({ severity: 'error', summary: describeError(error) });
      },
    });
  }

  private adoptSettings(view: IntegrationSettingsView): void {
    this.settings.set(view);
    this.form.set(toForm(view));
  }

  protected enabled(key: IntegrationKey): boolean {
    const status = this.status.value();
    return status ? ENABLED[key](status) : false;
  }

  protected setRepository(): void {
    this.settingRemote.set(true);
    this.api.setRepository(this.remote()).subscribe({
      next: ({ origin }) => {
        this.settingRemote.set(false);
        this.remote.set('');
        this.status.reload();
        this.toast.add({ severity: 'success', summary: `${this.text.repository.done} ${origin}` });
      },
      error: error => {
        this.settingRemote.set(false);
        this.toast.add({ severity: 'error', summary: describeError(error) });
      },
    });
  }

  protected findChats(): void {
    this.api.listTelegramChats().subscribe({
      next: chats => {
        this.chats.set(chats);
        if (chats.length === 1) this.setField('telegramChatId', chats[0].id);
      },
      error: error => this.toast.add({ severity: 'error', summary: describeError(error) }),
    });
  }

  protected sendTestTelegram(): void {
    this.api.sendTestTelegram().subscribe({
      next: ({ sent }) => this.toast.add({ severity: 'success', summary: `${this.text.telegram.sent} ${sent}` }),
      error: error => this.toast.add({ severity: 'error', summary: describeError(error) }),
    });
  }

  protected sendTestMail(): void {
    this.api.sendTestMail().subscribe({
      next: ({ sent }) => this.toast.add({ severity: 'success', summary: `${this.text.email.sent} ${sent.join(', ')}` }),
      error: error => this.toast.add({ severity: 'error', summary: describeError(error) }),
    });
  }

  protected previewJira(): void {
    this.previewing.set(true);
    this.importResult.set(null);
    this.api.previewJira(this.jql()).subscribe({
      next: items => {
        this.preview.set(items);
        this.selected.set(new Set(items.filter(i => !i.importedAs).map(i => i.issue.key)));
        this.previewing.set(false);
      },
      error: error => {
        this.previewing.set(false);
        this.toast.add({ severity: 'error', summary: describeError(error) });
      },
    });
  }

  protected toggle(key: string): void {
    const next = new Set(this.selected());
    if (next.has(key)) next.delete(key); else next.add(key);
    this.selected.set(next);
  }

  protected importJira(): void {
    const keys = this.importable().map(i => i.issue.key);
    this.api.importJira(this.jql(), keys).subscribe({
      next: result => {
        this.importResult.set(result);
        this.status.reload();
        this.previewJira();
        this.toast.add({ severity: 'success', summary: `${this.text.jira.imported}: ${result.created.map(row => `${row.key} → ${row.taskId}`).join(', ') || '—'}` });
      },
      error: error => this.toast.add({ severity: 'error', summary: describeError(error) }),
    });
  }

  protected fetchFrame(): void {
    this.fetching.set(true);
    this.api.fetchFrame(this.frameUrl()).subscribe({
      next: frame => {
        this.frames.update(list => [frame, ...list.filter(known => known.id !== frame.id)]);
        this.frameUrl.set('');
        this.fetching.set(false);
        this.status.reload();
      },
      error: error => {
        this.fetching.set(false);
        this.toast.add({ severity: 'error', summary: describeError(error) });
      },
    });
  }

  protected imageUrl(frame: FigmaFrame): string {
    return this.api.frameImageUrl(frame);
  }
}
