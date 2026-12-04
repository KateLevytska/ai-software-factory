// Jira issues become Factory tasks (thesis 2.4.2: a person's tasks enter the same cycle as the
// backlog's). An issue is imported once: the key → task id map is kept beside the project's
// settings. The role and kind come from labels `factory-role:<role>` / `factory-kind:<kind>`,
// otherwise from the settings; acceptance criteria are the list or checklist items under a
// heading that names them, otherwise every list item of the description.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  EventType,
  TaskState,
  type AgentRole,
  type FactoryEvent,
  type NewTaskRequest,
  type Task,
} from '../../../../../packages/contracts/src/index.ts';
import type { EventBus } from '../../events/event-bus.ts';
import type { JiraSettings } from '../config.ts';
import type { JiraClient, JiraIssue } from './jira-client.ts';

export interface ImportPreview {
  readonly issue: JiraIssue;
  readonly task: NewTaskRequest;
  /** The task id it was imported as earlier, if any. */
  readonly importedAs: string | null;
}
export interface ImportResult {
  readonly created: { key: string; taskId: string }[];
  readonly skipped: { key: string; taskId: string }[];
  readonly errors: { key: string; message: string }[];
}
export interface JiraStatus {
  readonly enabled: boolean;
  readonly site: string;
  readonly projectKey: string;
  readonly credentials: boolean;
  readonly imported: number;
  readonly lastError: string | null;
}
/** The orchestrator's part the import uses. */
export interface TaskBacklog {
  createTask(request: NewTaskRequest): Task;
  findTask(id: string): Task | undefined;
}
export interface JiraImportOptions {
  readonly settings: JiraSettings;
  readonly client: JiraClient | null;
  readonly mapFile: string;
  readonly backlog: TaskBacklog;
}

const AC_HEADING = /^(acceptance criteria|критерії приймання|критерии приемки|ac)\s*:?\s*$/i;
const ITEM = /^(?:-\s+|\[[ x]\]\s+|\d+[.)]\s+)(.+)$/;
const JSON_INDENT = 2;

/** Items from `from` on: the first run of list items (`stopAtGap`), or all of them. */
function listItems(lines: readonly string[], from: number, stopAtGap: boolean): string[] {
  const items: string[] = [];
  for (const line of lines.slice(from)) {
    const match = ITEM.exec(line);
    if (match) items.push(match[1].trim());
    else if (stopAtGap && items.length > 0) break;
  }
  return items;
}

/** Criteria from the description: items under the AC heading, else every list item. */
export function readCriteria(description: string): readonly string[] {
  const lines = description.split('\n').map(line => line.trim());
  const heading = lines.findIndex(line => AC_HEADING.test(line));
  const under = heading >= 0 ? listItems(lines, heading + 1, true) : [];
  return under.length > 0 ? under : listItems(lines, 0, false);
}

const describeError = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export class JiraImport {
  private readonly settings: JiraSettings;
  private readonly client: JiraClient | null;
  private readonly mapFile: string;
  private readonly backlog: TaskBacklog;
  private readonly map: Record<string, string>;
  private lastError: string | null = null;
  private stop: (() => void) | null = null;

  constructor(options: JiraImportOptions) {
    this.settings = options.settings;
    this.client = options.client;
    this.mapFile = options.mapFile;
    this.backlog = options.backlog;
    this.map = existsSync(this.mapFile)
      ? (JSON.parse(readFileSync(this.mapFile, 'utf8')) as Record<string, string>)
      : {};
  }

  status(): JiraStatus {
    return {
      enabled: this.settings.enabled,
      site: this.settings.site,
      projectKey: this.settings.projectKey,
      credentials: this.client !== null,
      imported: Object.keys(this.map).length,
      lastError: this.lastError,
    };
  }

  /** Issues the JQL finds, each with the task it would become. */
  async preview(jql = this.settings.jql): Promise<ImportPreview[]> {
    const issues = await this.search(jql);
    return issues.map(issue => ({ issue, task: this.toTask(issue), importedAs: this.map[issue.key] ?? null }));
  }

  async import(jql = this.settings.jql, keys: readonly string[] = []): Promise<ImportResult> {
    const result: ImportResult = { created: [], skipped: [], errors: [] };
    const issues = (await this.search(jql)).filter(issue => keys.length === 0 || keys.includes(issue.key));
    for (const issue of issues) await this.importOne(issue, result);
    this.save();
    return result;
  }

  /** Tells the issue when its task is done (writeBack). */
  attach(bus: EventBus): void {
    this.stop?.();
    if (!this.settings.writeBack || !this.client) return;
    this.stop = bus.subscribe(event => void this.follow(event));
  }
  detach(): void {
    this.stop?.();
    this.stop = null;
  }

  toTask(issue: JiraIssue): NewTaskRequest {
    const criteria = readCriteria(issue.description);
    const source = `${issue.url} (${issue.type}, ${issue.status}${issue.priority ? `, ${issue.priority}` : ''})`;
    return {
      title: issue.summary,
      description: `${issue.description || issue.summary}\n\nSource: ${source}`,
      role: (this.label(issue, 'role') ?? this.settings.defaultRole) as AgentRole,
      kind: this.label(issue, 'kind') ?? this.settings.defaultKind,
      acceptanceCriteria: criteria.length > 0 ? criteria : [issue.summary],
    };
  }

  private async importOne(issue: JiraIssue, result: ImportResult): Promise<void> {
    const known = this.map[issue.key];
    if (known && this.backlog.findTask(known)) {
      result.skipped.push({ key: issue.key, taskId: known });
      return;
    }
    try {
      const task = this.backlog.createTask(this.toTask(issue));
      this.map[issue.key] = task.id;
      result.created.push({ key: issue.key, taskId: task.id });
      await this.tell(issue.key, `Imported into the AI Software Factory as task ${task.id} (${task.role}, ${task.kind}).`);
    } catch (error) {
      result.errors.push({ key: issue.key, message: describeError(error) });
    }
  }

  private async follow(event: FactoryEvent): Promise<void> {
    if (event.type !== EventType.TaskStateChanged || !event.taskId) return;
    const state = String(event.data['to'] ?? '');
    const key = Object.keys(this.map).find(candidate => this.map[candidate] === event.taskId);
    if (!key) return;
    if (state === TaskState.Done) await this.tell(key, `Factory task ${event.taskId} is done: its branch passed review and QA.`);
    else if (state === TaskState.Failed) await this.tell(key, `Factory task ${event.taskId} failed.`);
  }

  /** A comment on the issue; a Jira failure is remembered, never thrown. */
  private async tell(key: string, text: string): Promise<void> {
    if (!this.settings.writeBack || !this.client) return;
    try {
      await this.client.comment(key, text);
    } catch (error) {
      this.lastError = describeError(error);
    }
  }

  private async search(jql: string): Promise<JiraIssue[]> {
    if (!this.client) throw new Error('Jira credentials missing: set JIRA_EMAIL and JIRA_API_TOKEN');
    try {
      const issues = await this.client.search(jql);
      this.lastError = null;
      return issues;
    } catch (error) {
      this.lastError = describeError(error);
      throw error;
    }
  }

  private label(issue: JiraIssue, name: string): string | undefined {
    const prefix = `${this.settings.labelPrefix}${name}:`;
    return issue.labels.find(candidate => candidate.startsWith(prefix))?.slice(prefix.length);
  }

  private save(): void {
    mkdirSync(dirname(this.mapFile), { recursive: true });
    writeFileSync(this.mapFile, `${JSON.stringify(this.map, null, JSON_INDENT)}\n`);
  }
}
