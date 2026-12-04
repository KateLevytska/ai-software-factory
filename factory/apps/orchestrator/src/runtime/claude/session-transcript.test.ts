import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { SessionTranscript } from './session-transcript.ts';
import { ProgressType } from '../agent-values.ts';
import type { AgentProgress } from '../provider.ts';

for (const fresh of [false, true]) {
  test(`SDK totals of a ${fresh ? 'fallback fresh' : 'resumed'} session count only new work`, () => {
    const events: AgentProgress[] = [];
    const transcript = new SessionTranscript({
      root: tmpdir(),
      writes: false,
      resumeTotals: {
        usage: { input: 10, output: 20, cacheRead: 100, cacheWrite: 30 },
        costUsd: 2,
      },
      emit: event => events.push(event),
    });
    if (fresh) transcript.startFresh();
    transcript.readMessage({
      type: 'result',
      subtype: 'success',
      total_cost_usd: 2.25,
      num_turns: 2,
      modelUsage: {
        sonnet: {
          inputTokens: 11,
          outputTokens: 25,
          cacheReadInputTokens: 130,
          cacheCreationInputTokens: 34,
        },
      },
    });
    const totals = events.filter(event => event.type === ProgressType.UsageTotal).at(-1);
    assert.deepEqual(
      totals && totals.usage,
      fresh
        ? { input: 11, output: 25, cacheRead: 130, cacheWrite: 34 }
        : { input: 1, output: 5, cacheRead: 30, cacheWrite: 4 }
    );
    assert.deepEqual(events.at(-1), {
      type: ProgressType.Cost,
      usd: fresh ? 2.25 : 0.25,
      sessionUsd: 2.25,
    });
  });
}

const writeText = (text: string) => ({
  type: 'assistant',
  message: { id: `m-${text.length}`, content: [{ type: 'text', text }] },
});

test('a prose summary after the JSON result does not hide the result (run-6, F-08)', () => {
  const transcript = new SessionTranscript({ root: tmpdir(), writes: false, emit: () => {} });
  const result = 'Done.\n\n```json\n{"status":"completed"}\n```';
  transcript.readMessages([writeText(result), writeText('The result JSON is in my last message.')]);
  assert.equal(transcript.finalText, result);
});

test('the last JSON block wins, and a session without one keeps its last text', () => {
  const transcript = new SessionTranscript({ root: tmpdir(), writes: false, emit: () => {} });
  transcript.readMessage(writeText('```json\n{"status":"failed"}\n```'));
  const latest = '```json\n{"status":"completed"}\n```';
  transcript.readMessage(writeText(latest));
  assert.equal(transcript.finalText, latest);
  const silent = new SessionTranscript({ root: tmpdir(), writes: false, emit: () => {} });
  silent.readMessage(writeText('I could not finish.'));
  assert.equal(silent.finalText, 'I could not finish.');
});
