// The product database (run-3, cases 11–13): .env present and complete, Docker running, the port
// free of other Factory repositories' containers, this repository's container up, the database of
// DATABASE_URL created. Each step either fixes what it can or stops with one action for a person.
import { appendFileSync, copyFileSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { ReportBuilder } from './environment-report.ts';
import type { LocalProcesses, Shell } from './local-processes.ts';
import {
  readComposeProject,
  parseDatabaseUrl,
  proposeInstallationSettings,
  readEnvFile,
  type DatabaseUrl,
} from './product-files.ts';

interface Container {
  readonly id: string;
  readonly name: string;
  readonly ports: string;
  readonly project: string;
  readonly workingDir: string;
}

/** What a connection like the product's says: the database exists, was created, or the error. */
enum DatabaseCheck {
  Exists = 'exists',
  Created = 'created',
}

const ENV_FILE = '.env';
const ENV_EXAMPLE = '.env.example';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const CONTAINER_FORMAT =
  '{{.ID}}\t{{.Names}}\t{{.Ports}}\t{{.Label "com.docker.compose.project"}}\t{{.Label "com.docker.compose.project.working_dir"}}';
const OUTPUT_TAIL = 200;
const ERROR_LINES = 3;
const NO_ANSWER = 'no answer';
const ERROR_PREFIX = /^error: /;
/** Connects like the product (its own `pg`) and creates the database when the server lacks it. */
const ENSURE_DATABASE_SCRIPT = `
  const { Client } = require('pg');
  const admin = new URL(process.argv[1]); admin.pathname = '/postgres';
  (async () => {
    const client = new Client({ connectionString: admin.toString(), connectionTimeoutMillis: 5000 });
    await client.connect();
    const found = await client.query('select 1 from pg_database where datname = $1', [process.argv[2]]);
    if (found.rowCount) { console.log('exists'); }
    else { await client.query('create database "' + process.argv[2].replace(/"/g, '""') + '"'); console.log('created'); }
    await client.end();
  })().catch(error => { console.log('error: ' + (error.code ? error.code + ' ' : '') + error.message); });`;

const readContainer = (line: string): Container => {
  const [id = '', name = '', ports = '', project = '', workingDir = ''] = line.split('\t');
  return { id, name, ports, project, workingDir };
};

/** What the history check prints when the database holds migrations the product does not have. */
const FOREIGN_HISTORY = 'foreign: ';
/** The last argument of the history scripts: which step runs (and how the tests tell them apart). */
enum HistoryStep {
  Check = 'history',
  Recreate = 'recreate',
}

/**
 * Applied migrations (Kysely's table) that have no file in the product's migrations/: the database
 * is left over from an earlier run of the Factory (run-4, case 13: every request answered 500).
 */
const CHECK_HISTORY_SCRIPT = `
  const { Client } = require('pg');
  const fs = require('fs');
  (async () => {
    const client = new Client({ connectionString: process.argv[1], connectionTimeoutMillis: 5000 });
    await client.connect();
    const table = await client.query("select to_regclass('public.kysely_migration') as name");
    const applied = table.rows[0].name
      ? (await client.query('select name from kysely_migration')).rows.map(row => row.name)
      : [];
    await client.end();
    const files = fs.existsSync('migrations')
      ? fs.readdirSync('migrations').map(file => file.replace(/\\.[cm]?[jt]s$/, ''))
      : [];
    const foreign = applied.filter(name => !files.includes(name));
    console.log(foreign.length ? '${FOREIGN_HISTORY}' + foreign.join(', ') : 'own');
  })().catch(error => { console.log('error: ' + error.message); });`;

/** Drops and creates the product's local database: its data is test data of the Factory's own runs. */
const RECREATE_DATABASE_SCRIPT = `
  const { Client } = require('pg');
  const admin = new URL(process.argv[1]); admin.pathname = '/postgres';
  const name = '"' + process.argv[2].replace(/"/g, '""') + '"';
  (async () => {
    const client = new Client({ connectionString: admin.toString(), connectionTimeoutMillis: 5000 });
    await client.connect();
    await client.query('drop database if exists ' + name + ' with (force)');
    await client.query('create database ' + name);
    await client.end();
    console.log('recreated');
  })().catch(error => { console.log('error: ' + error.message); });`;

export interface DatabaseRepairSetup {
  readonly backend: string;
  readonly shell: Shell;
  readonly processes: LocalProcesses;
  readonly report: ReportBuilder;
  /** Is this path inside the Factory's workspace (a product repository or a worktree)? */
  readonly isFactoryPath: (path: string) => boolean;
}

export class DatabaseRepair {
  private readonly setup: DatabaseRepairSetup;

  constructor(setup: DatabaseRepairSetup) {
    this.setup = setup;
  }

  private get report(): ReportBuilder {
    return this.setup.report;
  }

  async repair(): Promise<void> {
    const { backend } = this.setup;
    if (!existsSync(backend)) return;
    const envFile = this.completeEnvFile();
    const url = process.env['DATABASE_URL'] ?? readEnvFile(envFile)['DATABASE_URL'];
    const database = parseDatabaseUrl(url);
    if (!url || !database || !LOCAL_HOSTS.has(database.host)) return;
    // First the way the product itself connects: whichever PostgreSQL answers at DATABASE_URL
    // (this repository's container, or a local server) must have the database (run-3: the
    // container had it, the server the product reached did not).
    if (this.isReady(await this.ensureDatabase(url, database.database), database))
      return this.dropForeignHistory(url, database.database);
    if (!(await this.startContainer(database))) return;
    const after = await this.ensureDatabase(url, database.database);
    if (this.isReady(after, database)) return this.dropForeignHistory(url, database.database);
    this.report.noteProblem(
      `the product cannot reach its database "${database.database}" at ${database.host}:${database.port}: ${after}`
    );
  }

  /**
   * A local database that holds the migrations of another product (an earlier run kept the same
   * name and port) is created anew: the product's own migrations and its setup then run on an
   * empty database. Only test data of the Factory's runs lives there.
   */
  private async dropForeignHistory(url: string, database: string): Promise<void> {
    const history = await this.runHistoryStep(CHECK_HISTORY_SCRIPT, [url, HistoryStep.Check]);
    if (!history.startsWith(FOREIGN_HISTORY)) return;
    const foreign = history.slice(FOREIGN_HISTORY.length);
    const recreated = await this.runHistoryStep(RECREATE_DATABASE_SCRIPT, [
      url,
      database,
      HistoryStep.Recreate,
    ]);
    if (recreated === 'recreated')
      this.report.noteFixed(
        `created the database "${database}" anew: it held the migrations of another product (${foreign})`
      );
    else
      this.report.noteProblem(
        `the database "${database}" holds the migrations of another product (${foreign}) and could not be created anew: ${recreated}`
      );
  }

  /** The last line a history script printed. */
  private async runHistoryStep(script: string, args: readonly string[]): Promise<string> {
    const { out } = await this.setup.shell(
      process.execPath,
      ['-e', script, ...args],
      this.setup.backend
    );
    return out.trim().split('\n').at(-1) ?? '';
  }

  /** .env from .env.example, and the keys the product added to .env.example since (a renamed setting). */
  private completeEnvFile(): string {
    const { backend } = this.setup;
    const envFile = join(backend, ENV_FILE);
    const exampleFile = join(backend, ENV_EXAMPLE);
    if (!existsSync(envFile) && existsSync(exampleFile)) {
      copyFileSync(exampleFile, envFile);
      this.report.noteFixed('created backend/.env from .env.example');
    }
    const example = readEnvFile(exampleFile);
    const current = readEnvFile(envFile);
    const missing = Object.keys(example).filter(key => !(key in current));
    if (!existsSync(envFile)) return envFile;
    this.appendSettings(
      envFile,
      Object.fromEntries(missing.map(key => [key, example[key] ?? ''])),
      `added ${missing.join(', ')} from .env.example to backend/.env`
    );
    const installation = proposeInstallationSettings(exampleFile, { ...example, ...current });
    this.appendSettings(
      envFile,
      installation,
      `set ${Object.keys(installation).join(', ')} of the first admin in backend/.env (the password generated)`
    );
    return envFile;
  }

  private appendSettings(
    envFile: string,
    settings: Readonly<Record<string, string>>,
    fixed: string
  ): void {
    const lines = Object.entries(settings).map(([key, value]) => `${key}=${value}`);
    if (lines.length === 0) return;
    const separator = readFileSync(envFile, 'utf8').endsWith('\n') ? '' : '\n';
    appendFileSync(envFile, `${separator}${lines.join('\n')}\n`);
    this.report.noteFixed(fixed);
  }

  /** Whether the database is there now (and says so when the Factory created it). */
  private isReady(check: string, database: DatabaseUrl): boolean {
    if (check === DatabaseCheck.Created)
      this.report.noteFixed(
        `created the database "${database.database}" on ${database.host}:${database.port}`
      );
    return check === DatabaseCheck.Exists || check === DatabaseCheck.Created;
  }

  /** This repository's database container, up on a free port; false when a person must act first. */
  private async startContainer(database: DatabaseUrl): Promise<boolean> {
    const { backend, shell } = this.setup;
    const docker = await shell('docker', ['info', '--format', '{{.ServerVersion}}'], backend);
    if (docker.code !== 0) {
      this.report.noteProblem(
        'Docker is not running: start Docker Desktop; the Factory starts the product database itself then'
      );
      return false;
    }
    const ours = readComposeProject(backend);
    const holders = (await this.listContainers()).filter(container =>
      container.ports.includes(`:${database.port}->`)
    );
    for (const holder of holders.filter(container => !this.isOurs(container, ours)))
      await this.freePortOf(holder, database.port);
    const wasUp = holders.some(holder => holder.project === ours);
    if (this.report.hasProblems() || !(await this.isPortFree(database.port, wasUp))) return false;
    const up = await shell('docker', ['compose', 'up', '-d', '--wait', 'db'], backend);
    if (up.code !== 0) {
      const tail = up.out.split('\n').slice(-ERROR_LINES).join(' ');
      this.report.noteProblem(
        `the product database did not start (docker compose up -d db): ${tail}`
      );
      return false;
    }
    if (!wasUp)
      this.report.noteFixed(
        `started the product database (compose project ${ours}, port ${database.port})`
      );
    return true;
  }

  private isOurs(container: Container, ours: string): boolean {
    const here =
      !container.workingDir || resolve(container.workingDir) === resolve(this.setup.backend);
    return container.project === ours && here;
  }

  /** Another Factory repository's container is stopped; a foreign one is a person's to stop. */
  private async freePortOf(holder: Container, port: number): Promise<void> {
    if (!holder.workingDir || !this.setup.isFactoryPath(holder.workingDir)) {
      this.report.noteProblem(
        `port ${port} is held by container "${holder.name}" (project ${holder.project || 'none'}), which is not the Factory's: stop it (docker stop ${holder.name}), then resume`
      );
      return;
    }
    const stopped = await this.setup.shell('docker', ['stop', holder.id], this.setup.backend);
    if (stopped.code === 0)
      this.report.noteFixed(
        `stopped the database container "${holder.name}" of another Factory repository (${holder.workingDir}) that held port ${port}`
      );
    else
      this.report.noteProblem(
        `could not stop container "${holder.name}" on port ${port}: ${stopped.out.slice(-OUTPUT_TAIL)}`
      );
  }

  /** Without our container on it, the port must be free or Docker's own forward (likely a local PostgreSQL otherwise). */
  private async isPortFree(port: number, oursIsUp: boolean): Promise<boolean> {
    const { processes } = this.setup;
    if (oursIsUp || !(await processes.isPortInUse(port))) return true;
    const listener = await processes.findListener(port);
    if (listener && processes.isDockerForward(listener)) return true;
    const who = listener ? `${listener.command} (pid ${listener.pid})` : 'another program';
    this.report.noteProblem(
      `port ${port} is held by ${who} — likely a local PostgreSQL: stop it (e.g. brew services stop postgresql), then resume`
    );
    return false;
  }

  private async listContainers(): Promise<Container[]> {
    const { code, out } = await this.setup.shell(
      'docker',
      ['ps', '--format', CONTAINER_FORMAT],
      this.setup.backend
    );
    return code === 0 ? out.split('\n').filter(Boolean).map(readContainer) : [];
  }

  /** 'exists', 'created', or the error text. */
  private async ensureDatabase(url: string, database: string): Promise<string> {
    const { out } = await this.setup.shell(
      process.execPath,
      ['-e', ENSURE_DATABASE_SCRIPT, url, database],
      this.setup.backend
    );
    const last = out.trim().split('\n').at(-1) ?? '';
    if (last === DatabaseCheck.Exists || last === DatabaseCheck.Created) return last;
    return last.replace(ERROR_PREFIX, '') || NO_ANSWER;
  }
}
