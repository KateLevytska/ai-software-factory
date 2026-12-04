// The design review's page audit (run-6): runs the qa-playwright stack's page-audit tool with the
// QA sandbox's Playwright against the Product preview, and reads its report. Screenshots land in
// qa/reports/design/<run>/ (ignored by git), where the designer opens them.
import { execFile } from 'node:child_process';
import { join, relative } from 'node:path';
import type { PageAuditRequest } from '../orchestrator/orchestrator.types.ts';
import type { DesignAudit } from '../runtime/provider.ts';

export interface PageAuditOptions {
  readonly factoryRoot: string;
  readonly workspaceRoot: string;
  readonly baseUrl: string;
}

const TOOL = ['factory', 'stacks', 'qa-playwright', 'tools', 'page-audit.mjs'];
const QA_ROOT = 'qa';
const REPORT_DIR = ['qa', 'reports', 'design'];
/** One screen in two widths and up to two themes takes well under a minute; ten screens fit. */
const AUDIT_TIMEOUT_MS = 600_000;
/** The report is JSON lines of findings: a few MB at most. */
const MAX_OUTPUT_BYTES = 20_000_000;

function runTool(args: readonly string[], cwd: string): Promise<string> {
  return new Promise((resolveOutput, reject) => {
    execFile(
      process.execPath,
      [...args],
      { cwd, timeout: AUDIT_TIMEOUT_MS, maxBuffer: MAX_OUTPUT_BYTES },
      (error, stdout, stderr) => {
        if (error) reject(new Error(stderr.trim().split('\n').at(-1) || error.message));
        else resolveOutput(stdout);
      }
    );
  });
}

/** Photographs and measures the screens; shots come back repository-relative. */
export async function auditPages(
  options: PageAuditOptions,
  request: PageAuditRequest
): Promise<DesignAudit> {
  const out = join(options.workspaceRoot, ...REPORT_DIR, request.runId);
  const output = await runTool(
    [
      join(options.factoryRoot, ...TOOL),
      '--qa',
      join(options.workspaceRoot, QA_ROOT),
      '--base',
      options.baseUrl,
      '--out',
      out,
      '--screens',
      JSON.stringify(request.screens),
      '--themes',
      request.themes.join(','),
    ],
    options.workspaceRoot
  );
  const report = JSON.parse(output) as DesignAudit;
  return {
    ...report,
    shots: report.shots.map(shot => ({
      ...shot,
      file: relative(options.workspaceRoot, shot.file),
    })),
  };
}
