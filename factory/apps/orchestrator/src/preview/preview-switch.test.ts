// The Product preview changes only between runs, and the Factory in Auto works on main (run-5 review).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FactoryMode, type PreviewStatus } from '../../../../packages/contracts/src/index.ts';
import type { ServedExperiment } from './product-preview.ts';
import { checkPreviewSwitch, servePreviewMain, type ServedPreview } from './preview-switch.ts';

/** A preview that records what it was asked to serve. */
function buildPreview(servedFrom: string | null): ServedPreview & { served: (string | null)[] } {
  const served: (string | null)[] = [];
  return {
    served,
    describeStatus: () => ({ servedFrom }) as PreviewStatus,
    serve: async (experiment: ServedExperiment | null) => {
      served.push(experiment?.name ?? null);
    },
  };
}

test('an experiment is served only in Manual mode with no run in progress', () => {
  assert.throws(() => checkPreviewSwitch(FactoryMode.Auto, 0), /switch to Manual first/);
  assert.throws(() => checkPreviewSwitch(FactoryMode.Manual, 1), /1 run\(s\) in progress/);
  assert.doesNotThrow(() => checkPreviewSwitch(FactoryMode.Manual, 0));
});

test('Auto and Start bring the preview back to main, and only when it serves an experiment', async () => {
  const onExperiment = buildPreview('LAB-03');
  await servePreviewMain(onExperiment);
  assert.deepEqual(onExperiment.served, [null]);

  const onMain = buildPreview(null);
  await servePreviewMain(onMain);
  assert.deepEqual(onMain.served, []);

  await assert.doesNotReject(servePreviewMain(null));
});
