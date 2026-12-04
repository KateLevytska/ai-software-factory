// The frontend's static folder (public/) as the dev server serves it. Angular's dev server takes
// that folder when it builds: a file merged later — a designer's mockup, a brand picture — is
// answered with the app's not-found page until the next build (run-8: every mockup the Factory
// photographed was that page). A touch of the entry file makes it build again without stopping:
// QA keeps its running site. The preview waits until the merged files are served as they are on
// disk before anyone looks at them.
import { existsSync, readFileSync, utimesSync } from 'node:fs';
import { join } from 'node:path';

/** The folder the dev server serves as it is, inside the frontend. */
const STATIC_FOLDER = 'public';
/** A source file of every Angular app: touching it starts a build. */
const BUILD_TRIGGER = ['src', 'main.ts'];
const STATIC_DEFAULTS = { timeoutMs: 60_000, everyMs: 1000 } as const;

/** Reads what the server answers for a URL: the body, or null when it answers an error. */
export type BodyReader = (url: string) => Promise<Buffer | null>;

/** What tests replace: how a body is read, a file touched and a pause taken. */
export interface StaticFilesTools {
  readonly readBody?: BodyReader;
  readonly touch?: (file: string) => void;
  readonly pause?: (ms: number) => Promise<void>;
  readonly timeoutMs?: number;
  readonly everyMs?: number;
}

export interface StaticFilesOptions extends StaticFilesTools {
  /** The frontend folder in the repository (`frontend`). */
  readonly folder: string;
  /** The repository on disk. */
  readonly repositoryRoot: string;
  /** Where the frontend runs (http://localhost:4201). */
  readonly siteUrl: string;
}

const readBodyOverHttp: BodyReader = async url => {
  const response = await fetch(url).catch(() => null);
  return response?.ok ? Buffer.from(await response.arrayBuffer()) : null;
};

const touchFile = (file: string): void => {
  const now = new Date();
  utimesSync(file, now, now);
};

const waitFor = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms));

export class StaticFiles {
  private readonly options: StaticFilesOptions;

  constructor(options: StaticFilesOptions) {
    this.options = options;
  }

  /** The repository paths of the static folder among the changed ones, as the site serves them. */
  listServed(changed: readonly string[]): string[] {
    const prefix = `${this.options.folder}/${STATIC_FOLDER}/`;
    return changed.filter(path => path.startsWith(prefix)).map(path => path.slice(prefix.length));
  }

  /**
   * Builds again and waits until every file still on disk is served as it is there; false when
   * the time ran out (the caller restarts the server).
   */
  async refresh(served: readonly string[]): Promise<boolean> {
    const present = served.filter(path => existsSync(this.locate(path)));
    if (!present.length) return true;
    const { folder, repositoryRoot } = this.options;
    (this.options.touch ?? touchFile)(join(repositoryRoot, folder, ...BUILD_TRIGGER));
    const deadline = Date.now() + (this.options.timeoutMs ?? STATIC_DEFAULTS.timeoutMs);
    for (;;) {
      if (await this.areServed(present)) return true;
      if (Date.now() > deadline) return false;
      await (this.options.pause ?? waitFor)(this.options.everyMs ?? STATIC_DEFAULTS.everyMs);
    }
  }

  private locate(served: string): string {
    return join(this.options.repositoryRoot, this.options.folder, STATIC_FOLDER, served);
  }

  private async areServed(paths: readonly string[]): Promise<boolean> {
    const read = this.options.readBody ?? readBodyOverHttp;
    for (const path of paths) {
      const body = await read(new URL(path, `${this.options.siteUrl}/`).href);
      if (!body?.equals(readFileSync(this.locate(path)))) return false;
    }
    return true;
  }
}
