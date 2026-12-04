import { describe, it, expect, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MessageService } from 'primeng/api';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { IntegrationsPage } from './integrations-page';
import type { IntegrationsStatus } from './models/integrations.models';

const STATUS: IntegrationsStatus = {
  repository: { enabled: true, mode: 'github', url: 'https://github.com/x/y', origin: 'https://github.com/x/y.git', cliSignedIn: true, workspace: '/w', note: null },
  email: { enabled: true, transport: 'log', to: ['owner@example.com'], sent: 2, lastError: null },
  jira: { enabled: true, site: 'https://x.atlassian.net', projectKey: 'HB', credentials: true, imported: 1, lastError: null },
  figma: { enabled: false, token: false, frames: 0, lastError: null },
  telegram: { enabled: false, token: false, chatId: '', sent: 0, lastError: null },
};

describe('IntegrationsPage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IntegrationsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        { provide: FactoryStateService, useValue: { version: signal(0) } },
      ],
    }).compileComponents();
  });

  it('shows each integration with its state, and previews a Jira import', async () => {
    const fixture = TestBed.createComponent(IntegrationsPage);
    fixture.detectChanges();
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(request => request.url.endsWith('/integrations/figma/frames')).flush([]);
    http.expectOne(request => request.url.endsWith('/integrations/settings')).flush({ email: { enabled: true, from: 'f', to: ['owner@example.com'], states: ['DONE'], smtpHost: '', smtpPort: 587, smtpUser: '' }, jira: { ...STATUS.jira, jql: '', defaultRole: 'frontend-agent', defaultKind: 'form', labelPrefix: 'factory-', writeBack: true }, figma: { enabled: false, scale: 2 }, telegram: { enabled: false, chatId: '' }, secrets: { resendApiKey: false, smtpPassword: false, telegramBotToken: false, jiraEmail: true, jiraApiToken: true, figmaToken: false } });
    http.expectOne(request => request.url.endsWith('/integrations')).flush(STATUS);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[data-integration="repository"]')?.textContent).toContain('connected');
    expect(element.querySelector('[data-integration="figma"]')?.textContent).toContain('not configured');
    (element.querySelector('[data-integration="jira"] form') as HTMLFormElement).requestSubmit();
    await fixture.whenStable();
    http
      .expectOne(request => request.url.includes('/integrations/jira/preview'))
      .flush([
        { issue: { key: 'HB-7', summary: 'Login', type: 'Story', status: 'To Do', url: 'u', labels: [] }, task: { title: 'Login', role: 'frontend-agent', kind: 'form', acceptanceCriteria: ['a'] }, importedAs: null },
        { issue: { key: 'HB-8', summary: 'Rooms', type: 'Story', status: 'To Do', url: 'u', labels: [] }, task: { title: 'Rooms', role: 'frontend-agent', kind: 'list', acceptanceCriteria: [] }, importedAs: 'F-03' },
      ]);
    await fixture.whenStable();
    expect(element.querySelector('[data-jira-preview]')?.textContent).toContain('HB-7');
    expect(element.querySelector('[data-jira-preview]')?.textContent).toContain('already F-03');
    expect(element.querySelector('[data-jira-preview] p-button button')?.textContent).toContain('(1)');
    (element.querySelector('[data-settings-for="jira"] button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect((document.querySelector('[data-settings-dialog] input[type=url]') as HTMLInputElement).value).toBe('https://x.atlassian.net');
  });
});
