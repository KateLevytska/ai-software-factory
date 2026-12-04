import { ShellActivity } from '@contracts';
import type { AgentAnalytics, RunAnalytics } from '@contracts';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import { USD_DECIMALS } from '@shared/models/units.constants';
import { formatDuration } from '@shared/utils/format-duration.util';
import type { AgentAnalyticsRow, AnalyticsLine } from '../models/lab.model';

const TOKENS = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const NO_VALUE = '—';

const formatUsd = (value: number): string => `$${value.toFixed(USD_DECIMALS)}`;
const formatPercent = (value: number | null): string => (value === null ? NO_VALUE : `${value}%`);
const joinCounts = (counts: Readonly<Record<string, number>>): string =>
  Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([name, count]) => `${name} ${count}`)
    .join(' · ') || NO_VALUE;

function describeReads(run: RunAnalytics): string {
  const again = run.repeatedReads.map(read => `${read.path} ×${read.times}`).join(', ');
  return again ? `${run.filesRead} · read again: ${again}` : String(run.filesRead);
}

/** What one run did and cost, line by line (the analytics under a step). */
export function describeRunAnalytics(run: RunAnalytics): AnalyticsLine[] {
  const { tokens } = run;
  return [
    {
      label: 'Time',
      value: `${formatDuration(run.durationMs)} · checks ${formatDuration(run.checksMs)}`,
    },
    {
      label: 'Tokens in',
      value: `fresh ${TOKENS.format(tokens.input)} · cache read ${TOKENS.format(tokens.cacheRead)} · cache write ${TOKENS.format(tokens.cacheWrite)} · hit ${run.cacheHitPercent}%`,
    },
    { label: 'Tokens out', value: TOKENS.format(tokens.output) },
    {
      label: 'Context',
      value: `${TOKENS.format(run.contextTokens)} selected · prompt ${run.promptTokens === null ? NO_VALUE : TOKENS.format(run.promptTokens)} · ${run.skillsLoaded} skills${run.resumed ? ' · resumed session' : ''}`,
    },
    {
      label: 'Tools',
      value: `${run.toolCalls} calls · ${run.toolErrors} errors · ${run.toolDenied} denied · ${joinCounts(run.byTool)}`,
    },
    {
      label: 'Shell',
      value: joinCounts(
        Object.fromEntries(
          Object.values(ShellActivity).map(activity => [activity, run.shell[activity]])
        )
      ),
    },
    { label: 'Files read', value: describeReads(run) },
    {
      label: 'Files changed',
      value: `${run.filesChanged} · +${run.insertions} −${run.deletions}`,
    },
    {
      label: 'Checks',
      value: `${run.checksTotal}${run.checksFailed.length ? ` · failed: ${run.checksFailed.join(', ')}` : ''}`,
    },
    ...run.denials.map(denial => ({ label: 'Denied', value: denial })),
  ];
}

/** One agent's averages as the comparison table shows them. */
export function buildAgentAnalyticsRow(agent: AgentAnalytics): AgentAnalyticsRow {
  return {
    role: agent.role,
    agent: AGENT_ROLE_PRESENTATION[agent.role].label,
    runs: `${agent.succeeded}/${agent.runs}`,
    checks: formatPercent(agent.checksPassPercent),
    approval: formatPercent(agent.approvalPercent),
    cost: formatUsd(agent.avgCostUsd),
    time: formatDuration(agent.avgDurationMs),
    turns: agent.avgTurns,
    tokens: `${TOKENS.format(agent.avgInputTokens)} / ${TOKENS.format(agent.avgOutputTokens)}`,
    cache: `${agent.avgCacheHitPercent}%`,
    tools: agent.avgToolCalls,
    denied: agent.avgDenied,
    repeated: agent.avgRepeatedReads,
    total: formatUsd(agent.totalCostUsd),
  };
}
