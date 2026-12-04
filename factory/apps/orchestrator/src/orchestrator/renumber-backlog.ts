// A backlog item whose id an existing task already has is renumbered by the Factory, with every
// reference to it in the proposed backlog, instead of sending the backlog back to the agent
// (run-9: P-02 lost a $2.57 attempt to "D-07: already in the backlog", a mechanical clash).
import type { BacklogItem } from '../runtime/provider.ts';

/** `D-07` → prefix `D`, number 7, width 2. */
const TASK_ID = /^(?<prefix>[A-Z]+)-(?<number>\d+)$/;

export interface Renumbered {
  readonly items: readonly BacklogItem[];
  /** Old id → new id, for each item that moved. */
  readonly moved: ReadonlyMap<string, string>;
}

/** The next id of the prefix that neither a task nor another proposed item has. */
function allocateId(id: string, taken: Set<string>): string | null {
  const parts = TASK_ID.exec(id)?.groups;
  if (!parts) return null;
  const width = parts['number']!.length;
  let number = Number(parts['number']);
  let next = id;
  while (taken.has(next)) next = `${parts['prefix']}-${String(++number).padStart(width, '0')}`;
  return next;
}

/** A text with each moved id replaced as a whole word. */
function replaceIds(text: string, moved: ReadonlyMap<string, string>): string {
  return text.replace(/\b[A-Z]+-\d+\b/g, id => moved.get(id) ?? id);
}

/**
 * Renumbers the proposed items whose ids are taken by existing tasks. A reference inside the proposed
 * backlog to a moved id means the proposed item: the agent numbered its own work.
 */
export function renumberTakenIds(
  items: readonly BacklogItem[],
  existing: ReadonlySet<string>
): Renumbered {
  const taken = new Set([...existing, ...items.map(item => item.id)]);
  const moved = new Map<string, string>();
  for (const item of items.filter(candidate => existing.has(candidate.id))) {
    const next = allocateId(item.id, taken);
    if (!next) continue;
    taken.add(next);
    moved.set(item.id, next);
  }
  if (!moved.size) return { items, moved };
  const rename = (id: string): string => moved.get(id) ?? id;
  return {
    moved,
    items: items.map(item => ({
      ...item,
      id: rename(item.id),
      description: replaceIds(item.description, moved),
      dependsOn: item.dependsOn.map(rename),
      ...(item.verifies ? { verifies: item.verifies.map(rename) } : {}),
    })),
  };
}
