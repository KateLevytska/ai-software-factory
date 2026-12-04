import type { AgentRole, FactoryEvent } from '@contracts';

/**
 * The agent role an event belongs to: the event's own `agent` field (thesis 2.6.1),
 * or, for logs written before the field existed, the role of the run it belongs to.
 */
export function findEventAgent(
  event: FactoryEvent,
  roleOfRun: ReadonlyMap<string, AgentRole>
): AgentRole | null {
  return event.agent ?? (event.runId ? roleOfRun.get(event.runId) : undefined) ?? null;
}
