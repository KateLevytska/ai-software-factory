// Transactional state of the Factory (thesis 3.4). node:sqlite locally; the
// repository functions are the seam for RDS PostgreSQL later (thesis 3.3.2).
import { DatabaseSync } from 'node:sqlite';
import type {
  AgentPromptTexts,
  AgentRole,
  ArtifactVersion,
  EventType,
  ProductDecision,
  FactoryEvent,
  LabExperiment,
  ProjectSummary,
  Run,
  Task,
} from '../../../../packages/contracts/src/index.ts';
import { currentState } from '../../../../packages/contracts/src/index.ts';
import type { AgentResult, OwnerNote } from '../runtime/provider.ts';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, task_id TEXT NOT NULL, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  type TEXT NOT NULL,
  project_id TEXT NOT NULL,
  task_id TEXT,
  run_id TEXT,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_task ON events(task_id);
CREATE TABLE IF NOT EXISTS commands (id TEXT PRIMARY KEY, ts TEXT NOT NULL, result TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS feedback (task_id TEXT PRIMARY KEY, text TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS results (run_id TEXT PRIMARY KEY, task_id TEXT NOT NULL, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS artifacts (id TEXT PRIMARY KEY, type TEXT NOT NULL, version INTEGER NOT NULL, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS decisions (seq INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT NOT NULL, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS owner_notes (seq INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT NOT NULL, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS run_prompts (run_id TEXT PRIMARY KEY, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS lab_experiments (id TEXT PRIMARY KEY, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS waivers (task_id TEXT NOT NULL, gate TEXT NOT NULL, rule TEXT NOT NULL, file TEXT NOT NULL, reason TEXT NOT NULL, PRIMARY KEY (task_id, gate, rule, file));
`;

/** Tables whose rows belong to one task (task_id): removed with an experiment of the Agent lab. */
const TASK_TABLES = [
  'runs',
  'results',
  'events',
  'feedback',
  'decisions',
  'owner_notes',
  'waivers',
] as const;

/** Sub-runs of a task (review, QA verification and its review) are not results of the task itself. */
// Sub-runs: reviews (R-B-01-4-review, a repeated one R-B-01-4-review-2), design reviews
// (R-F-02-2-design, -design-2) and QA runs (R-B-01-4-qa1…). A brand task's variants runs
// (R-D-01-variants, -variants-2) draw items, not the brand: never its result. Run-11: a design
// review counted as the task's run, so the next design review judged it and never saw its previous one.
const OWN_RUN =
  "run_id NOT GLOB '*-review' AND run_id NOT GLOB '*-review-[0-9]*' AND run_id NOT GLOB '*-design' AND run_id NOT GLOB '*-design-[0-9]*' AND run_id NOT GLOB '*-qa[0-9]*' AND run_id NOT GLOB '*-variants' AND run_id NOT GLOB '*-variants-[0-9]*'";

/** A QA run or its review: R-B-01-4-qa1, R-B-01-4-qa1-2-review. */
const QA_RUN = /-qa\d/;

export interface Waiver {
  readonly taskId: string;
  readonly gate: string;
  readonly rule: string;
  readonly file: string;
  readonly reason: string;
}

export type ProjectRecord = Omit<ProjectSummary, 'totals' | 'running'>;

const EVENT_COLUMNS = 'seq, ts, type, project_id, task_id, run_id, agent, status, data';

interface EventRow {
  readonly seq: number;
  readonly ts: string;
  readonly type: EventType;
  readonly project_id: string;
  readonly task_id: string | null;
  readonly run_id: string | null;
  readonly agent: AgentRole | null;
  readonly status: string | null;
  readonly data: string;
}

const readEventRow = (row: EventRow): FactoryEvent => ({
  seq: row.seq,
  ts: row.ts,
  type: row.type,
  projectId: row.project_id,
  taskId: row.task_id,
  runId: row.run_id,
  agent: row.agent,
  status: row.status,
  data: JSON.parse(row.data) as Record<string, unknown>,
});

export class FactoryStore {
  private readonly db: DatabaseSync;

  constructor(path = ':memory:') {
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec(SCHEMA);
    // Event logs written before `agent` and `status` existed keep their rows.
    for (const column of ['agent', 'status'])
      try {
        this.db.exec(`ALTER TABLE events ADD COLUMN ${column} TEXT`);
      } catch {
        // the column is already there
      }
  }

  /** Result of a command already applied under this idempotency key (thesis 3.5.1). */
  findCommand<T>(id: string): T | undefined {
    const row = this.db.prepare('SELECT result FROM commands WHERE id = ?').get(id) as
      { result: string } | undefined;
    return row ? (JSON.parse(row.result) as T) : undefined;
  }

  saveCommand(id: string, result: unknown): void {
    this.db
      .prepare('INSERT OR IGNORE INTO commands (id, ts, result) VALUES (?, ?, ?)')
      .run(id, new Date().toISOString(), JSON.stringify(result));
  }

  /** Diagnostics the next attempt of a task receives; kept in the store so a restart does not lose them. */
  readFeedback(taskId: string): string | null {
    const row = this.db.prepare('SELECT text FROM feedback WHERE task_id = ?').get(taskId) as
      { text: string } | undefined;
    return row?.text ?? null;
  }

  saveFeedback(taskId: string, text: string | null): void {
    if (text === null) this.db.prepare('DELETE FROM feedback WHERE task_id = ?').run(taskId);
    else
      this.db
        .prepare('INSERT OR REPLACE INTO feedback (task_id, text) VALUES (?, ?)')
        .run(taskId, text);
  }

  saveProject(project: ProjectRecord): void {
    this.db
      .prepare('INSERT OR REPLACE INTO projects (id, doc) VALUES (?, ?)')
      .run(project.id, JSON.stringify(project));
  }

  findProject(id: string): ProjectRecord | undefined {
    const row = this.db.prepare('SELECT doc FROM projects WHERE id = ?').get(id) as
      { doc: string } | undefined;
    return row ? (JSON.parse(row.doc) as ProjectRecord) : undefined;
  }

  saveTask(task: Task): void {
    this.db
      .prepare('INSERT OR REPLACE INTO tasks (id, project_id, doc) VALUES (?, ?, ?)')
      .run(task.id, task.projectId, JSON.stringify(task));
  }

  listTasks(projectId: string): Task[] {
    return (
      this.db.prepare('SELECT doc FROM tasks WHERE project_id = ? ORDER BY id').all(projectId) as {
        doc: string;
      }[]
    ).map(row => readTask(row.doc));
  }

  findTask(id: string): Task | undefined {
    const row = this.db.prepare('SELECT doc FROM tasks WHERE id = ?').get(id) as
      { doc: string } | undefined;
    return row ? readTask(row.doc) : undefined;
  }

  /** What a run's agent was told (system and task prompt). */
  saveRunPrompt(runId: string, prompt: AgentPromptTexts): void {
    this.db
      .prepare('INSERT OR REPLACE INTO run_prompts (run_id, doc) VALUES (?, ?)')
      .run(runId, JSON.stringify(prompt));
  }

  findRunPrompt(runId: string): AgentPromptTexts | undefined {
    const row = this.db.prepare('SELECT doc FROM run_prompts WHERE run_id = ?').get(runId) as
      { doc: string } | undefined;
    return row ? (JSON.parse(row.doc) as AgentPromptTexts) : undefined;
  }

  /** Experiments of the Agent lab, oldest first. */
  listLabExperiments(): LabExperiment[] {
    return (
      this.db.prepare('SELECT doc FROM lab_experiments ORDER BY id').all() as { doc: string }[]
    ).map(row => JSON.parse(row.doc) as LabExperiment);
  }

  findLabExperiment(id: string): LabExperiment | undefined {
    const row = this.db.prepare('SELECT doc FROM lab_experiments WHERE id = ?').get(id) as
      { doc: string } | undefined;
    return row ? (JSON.parse(row.doc) as LabExperiment) : undefined;
  }

  /**
   * Removes an experiment of the Agent lab with its task and everything its runs left: runs, their
   * prompts and results, events and notes. Its analytics go with it.
   */
  deleteLabExperiment(id: string): void {
    this.db.exec('BEGIN');
    try {
      this.db
        .prepare('DELETE FROM run_prompts WHERE run_id IN (SELECT id FROM runs WHERE task_id = ?)')
        .run(id);
      for (const table of TASK_TABLES)
        this.db.prepare(`DELETE FROM ${table} WHERE task_id = ?`).run(id);
      this.db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
      this.db.prepare('DELETE FROM lab_experiments WHERE id = ?').run(id);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  saveLabExperiment(experiment: LabExperiment): void {
    this.db
      .prepare('INSERT OR REPLACE INTO lab_experiments (id, doc) VALUES (?, ?)')
      .run(experiment.id, JSON.stringify(experiment));
  }

  saveRun(run: Run): void {
    this.db
      .prepare('INSERT OR REPLACE INTO runs (id, task_id, doc) VALUES (?, ?, ?)')
      .run(run.id, run.taskId, JSON.stringify(run));
  }

  run(id: string): Run | undefined {
    const row = this.db.prepare('SELECT doc FROM runs WHERE id = ?').get(id) as
      { doc: string } | undefined;
    return row ? (JSON.parse(row.doc) as Run) : undefined;
  }

  listRuns(): Run[] {
    return (this.db.prepare('SELECT doc FROM runs ORDER BY rowid').all() as { doc: string }[]).map(
      row => JSON.parse(row.doc) as Run
    );
  }

  /** Structured result of a run that completed (the agent's output, thesis 3.3.1). */
  saveResult(result: AgentResult): void {
    this.db
      .prepare('INSERT OR REPLACE INTO results (run_id, task_id, doc) VALUES (?, ?, ?)')
      .run(result.runId, result.taskId, JSON.stringify(result));
  }

  /** The newest completed result of a task's own runs (review runs are stored under their own run id). */
  findLatestResult(taskId: string): AgentResult | undefined {
    const row = this.db
      .prepare(
        `SELECT doc FROM results WHERE task_id = ? AND ${OWN_RUN} ORDER BY rowid DESC LIMIT 1`
      )
      .get(taskId) as { doc: string } | undefined;
    return row ? (JSON.parse(row.doc) as AgentResult) : undefined;
  }

  /** Every completed result of a task's own runs, oldest first. */
  listResults(taskId: string): AgentResult[] {
    return (
      this.db
        .prepare(`SELECT doc FROM results WHERE task_id = ? AND ${OWN_RUN} ORDER BY rowid`)
        .all(taskId) as { doc: string }[]
    ).map(row => JSON.parse(row.doc) as AgentResult);
  }

  /** The reviews of a task's runs, oldest first: of its own work, or (`ofQa`) of its QA tests. */
  listReviews(taskId: string, ofQa: boolean): AgentResult[] {
    return (
      this.db
        .prepare(`SELECT doc FROM results WHERE task_id = ? AND NOT (${OWN_RUN}) ORDER BY rowid`)
        .all(taskId) as { doc: string }[]
    )
      .map(row => JSON.parse(row.doc) as AgentResult)
      .filter(result => result.review !== undefined && QA_RUN.test(result.runId) === ofQa);
  }

  /** The QA runs of a task (not their reviews), oldest first. */
  listQaResults(taskId: string): AgentResult[] {
    return (
      this.db
        .prepare(`SELECT doc FROM results WHERE task_id = ? AND NOT (${OWN_RUN}) ORDER BY rowid`)
        .all(taskId) as { doc: string }[]
    )
      .map(row => JSON.parse(row.doc) as AgentResult)
      .filter(result => result.review === undefined && QA_RUN.test(result.runId));
  }

  /** The stored result of one run (any purpose). */
  findResult(runId: string): AgentResult | undefined {
    const row = this.db.prepare('SELECT doc FROM results WHERE run_id = ?').get(runId) as
      { doc: string } | undefined;
    return row ? (JSON.parse(row.doc) as AgentResult) : undefined;
  }

  /** Number of the task's own runs so far (reviews and QA verifications not counted): the next run is this + 1. */
  ownRunCount(taskId: string): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS n FROM runs WHERE task_id = ? AND ${OWN_RUN.replace(/run_id/g, 'id')}`
      )
      .get(taskId) as { n: number };
    return row.n;
  }

  /** The decision log: answers of the product owner, oldest first. */
  saveDecision(decision: ProductDecision): void {
    this.db
      .prepare('INSERT INTO decisions (task_id, doc) VALUES (?, ?)')
      .run(decision.taskId, JSON.stringify(decision));
  }

  listDecisions(): ProductDecision[] {
    return (
      this.db.prepare('SELECT doc FROM decisions ORDER BY seq').all() as { doc: string }[]
    ).map(row => JSON.parse(row.doc) as ProductDecision);
  }

  /** A person's comment on a task: every agent of that task reads it (run-4, case 37). */
  saveOwnerNote(note: OwnerNote): void {
    this.db
      .prepare('INSERT INTO owner_notes (task_id, doc) VALUES (?, ?)')
      .run(note.taskId, JSON.stringify(note));
  }

  listOwnerNotes(taskId: string): OwnerNote[] {
    return (
      this.db.prepare('SELECT doc FROM owner_notes WHERE task_id = ? ORDER BY seq').all(taskId) as {
        doc: string;
      }[]
    ).map(row => JSON.parse(row.doc) as OwnerNote);
  }

  /** A person decided that a finding of a check is wrong for this task (the check, not the code, is at fault). */
  saveWaiver(waiver: Waiver): void {
    this.db
      .prepare(
        'INSERT OR REPLACE INTO waivers (task_id, gate, rule, file, reason) VALUES (?, ?, ?, ?, ?)'
      )
      .run(waiver.taskId, waiver.gate, waiver.rule, waiver.file, waiver.reason);
  }

  listWaivers(taskId: string): Waiver[] {
    return (
      this.db
        .prepare('SELECT task_id, gate, rule, file, reason FROM waivers WHERE task_id = ?')
        .all(taskId) as {
        task_id: string;
        gate: string;
        rule: string;
        file: string;
        reason: string;
      }[]
    ).map(row => ({
      taskId: row.task_id,
      gate: row.gate,
      rule: row.rule,
      file: row.file,
      reason: row.reason,
    }));
  }

  /** Appends an artifact version; versions are immutable (thesis 3.4: ArtifactVersion). */
  saveArtifact(artifact: ArtifactVersion): void {
    this.db
      .prepare('INSERT INTO artifacts (id, type, version, doc) VALUES (?, ?, ?, ?)')
      .run(artifact.id, artifact.type, artifact.version, JSON.stringify(artifact));
  }

  /** All versions in the order they were approved. */
  listArtifacts(): ArtifactVersion[] {
    return (
      this.db.prepare('SELECT doc FROM artifacts ORDER BY rowid').all() as { doc: string }[]
    ).map(row => JSON.parse(row.doc) as ArtifactVersion);
  }

  /** The newest version of each artifact path. */
  listCurrentArtifacts(): ArtifactVersion[] {
    const latest = new Map<string, ArtifactVersion>();
    for (const artifact of this.listArtifacts())
      latest.set(`${artifact.type}|${artifact.path}`, artifact);
    return [...latest.values()];
  }

  /** Appends an event; the log is append-only (thesis 2.6.1). */
  appendEvent(event: Omit<FactoryEvent, 'seq' | 'ts'>): FactoryEvent {
    const ts = new Date().toISOString();
    const result = this.db
      .prepare(
        'INSERT INTO events (ts, type, project_id, task_id, run_id, agent, status, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        ts,
        event.type,
        event.projectId,
        event.taskId,
        event.runId,
        event.agent ?? null,
        event.status ?? null,
        JSON.stringify(event.data)
      );
    return { ...event, seq: Number(result.lastInsertRowid), ts };
  }

  /** Events after `seq` (SSE replay after a reconnect, thesis 3.5). */
  listEventsAfter(seq: number, limit = 1000): FactoryEvent[] {
    return this.queryEvents('seq > ? ORDER BY seq LIMIT ?', seq, limit);
  }

  /** Events of the tasks whose id starts with a prefix (the Agent lab's LAB-), oldest first. */
  listEventsOfTasks(prefix: string): FactoryEvent[] {
    return this.queryEvents('task_id GLOB ? ORDER BY seq', `${prefix}*`);
  }

  /** Events WHERE `condition`, read into FactoryEvent. */
  private queryEvents(condition: string, ...params: readonly (string | number)[]): FactoryEvent[] {
    const rows = this.db
      .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE ${condition}`)
      .all(...params) as unknown as EventRow[];
    return rows.map(readEventRow);
  }

  readLastEventSeq(): number {
    const row = this.db.prepare('SELECT MAX(seq) AS seq FROM events').get() as {
      seq: number | null;
    };
    return row.seq ?? 0;
  }

  countEvents(type: EventType, match?: (data: Record<string, unknown>) => boolean): number {
    const rows = this.db.prepare('SELECT data FROM events WHERE type = ?').all(type) as {
      data: string;
    }[];
    return match
      ? rows.filter(row => match(JSON.parse(row.data) as Record<string, unknown>)).length
      : rows.length;
  }

  close(): void {
    this.db.close();
  }
}

/** A stored task in today's state names: runs before case 20/21 stored READY and TESTING. */
function readTask(doc: string): Task {
  const task = JSON.parse(doc) as Task;
  const state = currentState(task.state);
  return state === task.state ? task : { ...task, state };
}
