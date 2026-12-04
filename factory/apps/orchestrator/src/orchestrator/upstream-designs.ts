import { AgentRole, type Task } from '../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../runtime/provider.ts';
import { DESIGN_SYSTEM_BUILD_KIND, DesignKind } from '../quality/consistency/backlog-gates.ts';
import { listMockupArtifacts } from './mockup-artifacts.ts';

/** What the lookup reads: the project's tasks and each task's latest result. */
export interface DesignSource {
  readonly tasks: readonly Task[];
  readonly findLatestResult: (taskId: string) => AgentResult | undefined;
}

/**
 * The approved design files a task builds on, named so the agent reads them (run-8: F-09 had to
 * guess docs/design/screens/…), with their mockups, whose markup the screen takes as it is
 * (DEF-DS-07): the design system of any task upstream, and the screen designs the task names in
 * its own dependsOn — its own screen, not every screen reached through the design system builds
 * (run-12: F-13 was given all 20 mockups twice). A Design system build ports the design system
 * alone.
 */
export function listUpstreamDesigns(task: Task, source: DesignSource): string[] {
  const tasks = new Map(source.tasks.map(item => [item.id, item]));
  const systems = listUpstream(task, tasks).filter(item => item.kind === DesignKind.DesignSystem);
  const screens =
    task.kind === DESIGN_SYSTEM_BUILD_KIND
      ? []
      : task.dependsOn.flatMap(id => tasks.get(id) ?? []).filter(isScreenDesign);
  const files = [...systems, ...screens].flatMap(item => {
    const result = source.findLatestResult(item.id);
    if (!result?.screenDesign) return [];
    return [result.screenDesign.file, ...listMockupArtifacts(result).map(ref => ref.path)];
  });
  return [...new Set(files)];
}

/**
 * The designs QA checks screens against: those of the frontend tasks it verifies. An API
 * verification checks no screen and reads no design (run-12: 63 of 66 backend QA runs were
 * given the 20 mockups and opened none).
 */
export function listVerifiedDesigns(verified: readonly Task[], source: DesignSource): string[] {
  const screens = verified.filter(task => task.role === AgentRole.FrontendAgent);
  return [...new Set(screens.flatMap(task => listUpstreamDesigns(task, source)))];
}

const isScreenDesign = (task: Task): boolean => task.kind === DesignKind.ScreenDesign;

/** Every task the task depends on, directly or through others. */
function listUpstream(task: Task, tasks: ReadonlyMap<string, Task>): Task[] {
  const seen = new Set<string>();
  const pending = [...task.dependsOn];
  while (pending.length) {
    const id = pending.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    pending.push(...(tasks.get(id)?.dependsOn ?? []));
  }
  return [...seen].flatMap(id => tasks.get(id) ?? []);
}
