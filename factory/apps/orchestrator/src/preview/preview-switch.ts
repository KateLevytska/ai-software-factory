// Who the Product preview serves while agents work (run-5 review): a run in progress, QA above all,
// tests the product the preview serves, so the preview changes only between runs, and the Factory
// in Auto always works on main.
import { FactoryMode } from '../../../../packages/contracts/src/index.ts';
import type { ProductPreview } from './product-preview.ts';

/** The part of the preview that chooses what it serves. */
export type ServedPreview = Pick<ProductPreview, 'describeStatus' | 'serve'>;

/** An experiment may be served only in Manual mode and while no run is active. */
export function checkPreviewSwitch(mode: FactoryMode, activeRuns: number): void {
  if (mode !== FactoryMode.Manual)
    throw new Error('switch to Manual first: in Auto, QA tests the product the preview serves');
  if (activeRuns > 0)
    throw new Error(
      `${activeRuns} run(s) in progress test the product the preview serves: switch when they finish`
    );
}

/** Before the Factory works on its own (Auto, Start), the preview serves main again. */
export async function servePreviewMain(preview: ServedPreview | null): Promise<void> {
  if (preview && preview.describeStatus().servedFrom !== null) await preview.serve(null);
}
