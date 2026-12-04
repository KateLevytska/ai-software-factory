#!/usr/bin/env node
// Tokens and cost of a mode A+D run from the stream-json logs of its sessions,
// priced with the Factory's own formula (apps/orchestrator/src/runtime/pricing.ts) so A+D and C compare.
//
//   node --experimental-transform-types tools/summarize.mjs --factory <ai-software-factory> --run <run dir>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { factory: { type: 'string' }, run: { type: 'string' } } });
const RUN = resolve(values.run);
const pricingUrl = pathToFileURL(resolve(values.factory, 'apps/orchestrator/src/runtime/pricing.ts'));
const { computeCostUsd, addUsage, ZERO_USAGE } = await import(pricingUrl.href);

const LOGS = join(RUN, 'logs');
const sessionLogs = readdirSync(LOGS).filter((name) => /^session-\d+\.jsonl$/.test(name)).sort();

// A resumed session reports the usage of the whole conversation so far (run a-3: session 1's output tokens were
// session 0's plus its own). So per conversation only its latest result counts, never the sum of all results.
const latestUsageByConversation = new Map();
const sessions = [];
for (const name of sessionLogs) {
  const events = readFileSync(join(LOGS, name), 'utf8')
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
  const results = events.filter((event) => event.type === 'result');
  for (const result of results) latestUsageByConversation.set(result.session_id ?? name, result.modelUsage ?? {});
  const last = results.at(-1);
  sessions.push({
    log: name,
    subtype: last?.subtype ?? 'no result (stopped)',
    turns: last?.num_turns ?? null,
    durationMs: last?.duration_ms ?? null,
    reportedCostUsd: last?.total_cost_usd ?? null,
  });
}

const usageByModel = {};
for (const modelUsage of latestUsageByConversation.values()) {
  for (const [model, usage] of Object.entries(modelUsage)) {
    usageByModel[model] = addUsage(usageByModel[model] ?? ZERO_USAGE, {
      input: usage.inputTokens ?? 0,
      output: usage.outputTokens ?? 0,
      cacheRead: usage.cacheReadInputTokens ?? 0,
      cacheWrite: usage.cacheCreationInputTokens ?? 0,
    });
  }
}
const models = Object.entries(usageByModel).map(([model, usage]) => ({
  model,
  usage,
  costUsd: computeCostUsd(model, usage),
}));
const metrics = {
  sessions: sessions.length,
  sessions_note: 'cost = latest cumulative result of each conversation (resumed sessions report the whole conversation)',
  resumes: Math.max(0, sessions.length - 1),
  models,
  costUsd: models.reduce((sum, entry) => sum + entry.costUsd, 0),
  perSession: sessions,
};
writeFileSync(join(RUN, 'metrics.json'), `${JSON.stringify(metrics, null, 2)}\n`);
process.stdout.write(`${JSON.stringify({ sessions: metrics.sessions, costUsd: metrics.costUsd }, null, 2)}\n`);
