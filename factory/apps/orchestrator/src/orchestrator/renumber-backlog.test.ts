import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renumberTakenIds } from './renumber-backlog.ts';
import type { BacklogItem } from '../runtime/provider.ts';

const item = (id: string, dependsOn: string[] = [], verifies?: string[]): BacklogItem =>
  ({
    id,
    title: id,
    description: `${id} after ${dependsOn.join(', ')}`,
    dependsOn,
    ...(verifies ? { verifies } : {}),
  }) as unknown as BacklogItem;

test('a proposed id an existing task has moves to the next free one, with every reference to it (run-9 P-02)', () => {
  const { items, moved } = renumberTakenIds(
    [
      item('D-07'),
      item('D-08', ['D-07']),
      item('F-10', ['D-08', 'D-01']),
      item('Q-01', [], ['D-07']),
    ],
    new Set(['D-01', 'D-02', 'D-07', 'D-09'])
  );
  assert.deepEqual(Object.fromEntries(moved), { 'D-07': 'D-10' });
  assert.deepEqual(
    items.map(entry => [entry.id, entry.dependsOn, entry.verifies ?? []]),
    [
      ['D-10', [], []],
      ['D-08', ['D-10'], []],
      ['F-10', ['D-08', 'D-01'], []],
      ['Q-01', [], ['D-10']],
    ]
  );
  assert.equal(items[1]?.description, 'D-08 after D-10');
});

test('a backlog without clashes is returned as it is', () => {
  const backlog = [item('F-01'), item('F-02', ['F-01'])];
  const { items, moved } = renumberTakenIds(backlog, new Set(['P-01']));
  assert.equal(moved.size, 0);
  assert.equal(items, backlog);
});
