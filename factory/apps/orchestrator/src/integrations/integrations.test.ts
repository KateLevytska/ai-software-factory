import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adfToText } from './jira/jira-client.ts';
import { readCriteria } from './jira/jira-import.ts';
import { parseFrameUrl } from './figma/figma-frames.ts';
import { EmailNotifier, type MailTransport, type Mail } from './email/email-notifier.ts';
import { EventType, TaskState } from '../../../../packages/contracts/src/index.ts';
import { mergeSettings, viewSettings, type IntegrationSettings } from './config.ts';
import { toCloneUrl } from './repository/github-remote.ts';

test('ADF: paragraphs, headings, bullet and task items become lines', () => {
  const adf = { type: 'doc', content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Guests book a room.' }] },
    { type: 'heading', content: [{ type: 'text', text: 'Acceptance criteria' }] },
    { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'dates are validated' }] }] }] },
    { type: 'taskList', content: [{ type: 'taskItem', attrs: { state: 'TODO' }, content: [{ type: 'text', text: 'price shown for the whole stay' }] }] },
  ] };
  assert.equal(adfToText(adf), 'Guests book a room.\n\nAcceptance criteria\n- dates are validated\n[ ] price shown for the whole stay');
});

test('criteria: the items under the AC heading, else every list item', () => {
  assert.deepEqual(readCriteria('Story.\n\nAcceptance criteria\n- a\n- b\n\nNotes\n- not this'), ['a', 'b']);
  assert.deepEqual(readCriteria('Story.\n- one\n1. two'), ['one', 'two']);
  assert.deepEqual(readCriteria('Критерії приймання:\n[ ] готово\n[x] зроблено'), ['готово', 'зроблено']);
  assert.deepEqual(readCriteria('nothing'), []);
});

test('Figma link → file key and node id', () => {
  assert.deepEqual(parseFrameUrl('https://www.figma.com/design/AbC123/Hotel?node-id=12-34&t=x'), { fileKey: 'AbC123', nodeId: '12:34', url: 'https://www.figma.com/design/AbC123/Hotel?node-id=12-34&t=x' });
  assert.throws(() => parseFrameUrl('https://www.figma.com/design/AbC123/Hotel'), /node-id/);
});

test('e-mail: only the states a person acts on, with the task named', async () => {
  const sent: Mail[] = [];
  const transport: MailTransport = { name: 'test', async send(mail) { sent.push(mail); } };
  const store = { findTask: (id: string) => ({ id, title: 'Login page', role: 'frontend-agent' }) } as never;
  const notifier = new EmailNotifier({ settings: { enabled: true, from: 'f@x', to: ['o@x'], states: ['DONE', 'WAITING'], smtpHost: '', smtpPort: 587, smtpUser: '' }, transport, store, consoleUrl: 'http://console' });
  const event = (to: string) => ({ seq: 1, ts: '', type: EventType.TaskStateChanged, projectId: 'p', taskId: 'F-01', runId: null, data: { to } });
  assert.equal(notifier.compose(event(TaskState.InProgress)), null);
  assert.match(notifier.compose(event(TaskState.Done))!.subject, /F-01 Login page is done/);
  assert.match(notifier.compose(event(TaskState.Waiting))!.text, /http:\/\/console/);
  assert.match(notifier.compose(event(TaskState.Waiting))!.html ?? '', /WAITING[\s\S]*Open in console/);
  assert.match(notifier.compose({ ...event(''), type: EventType.FactoryPaused, data: { reason: 'limit' } })!.text, /limit/);
});

test('settings: a saved patch overrides yaml and env, an empty secret keeps the stored one', () => {
  const base: IntegrationSettings = {
    email: { enabled: false, from: 'a@x', to: [], states: ['DONE'], smtpHost: '', smtpPort: 587, smtpUser: '' },
    jira: { enabled: false, site: 'https://a.atlassian.net', projectKey: 'A', jql: '', defaultRole: 'frontend-agent', defaultKind: 'form', labelPrefix: 'factory-', writeBack: false },
    figma: { enabled: false, scale: 2 },
    telegram: { enabled: false, chatId: '' },
    secrets: { resendApiKey: null, smtpPassword: null, telegramBotToken: null, jiraEmail: 'me@x', jiraApiToken: 'old', figmaToken: null },
  };
  const next = mergeSettings(base, { jira: { site: 'https://b.atlassian.net/', projectKey: 'B' }, secrets: { jiraApiToken: '', figmaToken: 'fig' } });
  assert.equal(next.jira.site, 'https://b.atlassian.net');
  assert.equal(next.jira.projectKey, 'B');
  assert.equal(next.secrets.jiraApiToken, 'old');
  assert.deepEqual(viewSettings(next).secrets, { resendApiKey: false, smtpPassword: false, telegramBotToken: false, jiraEmail: true, jiraApiToken: true, figmaToken: true });
});

test('GitHub remote: owner/name or a GitHub URL', () => {
  assert.equal(toCloneUrl('kateryna/hotel-booking-app'), 'https://github.com/kateryna/hotel-booking-app.git');
  assert.equal(toCloneUrl('git@github.com:k/app.git'), 'git@github.com:k/app.git');
  assert.throws(() => toCloneUrl('not a repo'), /owner\/name/);
});
