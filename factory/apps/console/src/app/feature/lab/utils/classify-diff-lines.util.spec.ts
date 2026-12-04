import { describe, it, expect } from 'vitest';
import { classifyDiffLines } from './classify-diff-lines.util';

describe('classifyDiffLines', () => {
  it('marks headers, added and removed lines', () => {
    const lines = classifyDiffLines(
      'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n-old\n+new\n same\n'
    );
    expect(lines.map(line => [line.meta, line.added, line.removed])).toEqual([
      [true, false, false],
      [true, false, false],
      [true, false, false],
      [true, false, false],
      [false, false, true],
      [false, true, false],
      [false, false, false],
    ]);
  });
});
