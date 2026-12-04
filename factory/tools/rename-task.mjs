#!/usr/bin/env node
// Gives tasks new ids in a stopped Factory's database (run-3, case 55: tasks a person added got
// H-nn; the role's prefix is F-nn, B-nn…). Only tasks that have not run yet: their branches,
// runs and results carry the old id.
//
// Usage: node tools/rename-task.mjs <db> <old>=<new> [<old>=<new> …]
//   node tools/rename-task.mjs apps/orchestrator/run-3.db H-02=F-01 H-03=B-16
// Stop the orchestrator first: it keeps the database open and would overwrite the change.
import { DatabaseSync } from 'node:sqlite';

const [dbPath, ...pairs] = process.argv.slice(2);
const renames = pairs.map(pair => pair.split('='));
if (!dbPath || !renames.length || renames.some(r => r.length !== 2 || !r[0] || !r[1])) {
  console.error('usage: node tools/rename-task.mjs <db> <old>=<new> [<old>=<new> …]');
  process.exit(2);
}

try {
  await fetch('http://localhost:4300/api/project', { signal: AbortSignal.timeout(1000) });
  console.error('The orchestrator answers on :4300: stop it first, then rename.');
  process.exit(1);
} catch {
  // Not running: safe to change its database.
}

const db = new DatabaseSync(dbPath);
const ids = new Set(
  db
    .prepare('SELECT id FROM tasks')
    .all()
    .map(row => row.id)
);
for (const [from, to] of renames) {
  if (!ids.has(from)) throw new Error(`${from} is not a task`);
  if (ids.has(to)) throw new Error(`${to} already exists`);
  const runs = db.prepare('SELECT count(*) AS n FROM runs WHERE task_id = ?').get(from).n;
  if (runs)
    throw new Error(`${from} has already run (${runs} runs): its branch and results keep the id`);
}

db.exec('BEGIN');
try {
  for (const [from, to] of renames) {
    const row = db.prepare('SELECT doc FROM tasks WHERE id = ?').get(from);
    const doc = { ...JSON.parse(row.doc), id: to };
    db.prepare('UPDATE tasks SET id = ?, doc = ? WHERE id = ?').run(to, JSON.stringify(doc), from);
    db.prepare('UPDATE events SET task_id = ? WHERE task_id = ?').run(to, from);
    for (const table of ['feedback', 'decisions', 'waivers']) {
      db.prepare(`UPDATE ${table} SET task_id = ? WHERE task_id = ?`).run(to, from);
    }
    // Tasks that depend on the renamed one.
    for (const other of db.prepare('SELECT id, doc FROM tasks').all()) {
      const task = JSON.parse(other.doc);
      if (!task.dependsOn?.includes(from)) continue;
      task.dependsOn = task.dependsOn.map(id => (id === from ? to : id));
      db.prepare('UPDATE tasks SET doc = ? WHERE id = ?').run(JSON.stringify(task), other.id);
    }
    console.log(`${from} → ${to}`);
  }
  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}
db.close();
