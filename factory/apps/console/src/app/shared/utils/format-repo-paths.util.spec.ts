import { describe, it, expect } from 'vitest';
import { formatRepoPaths } from './format-repo-paths.util';

describe('repoPaths', () => {
  it('shows paths of the product repository and of task worktrees relative to the repository', () => {
    expect(
      formatRepoPaths(
        '/Users/k/Local Sites/thesis/ai-software-factory/workspace/hotel-booking-app/docs/product/backlog.md'
      )
    ).toBe('docs/product/backlog.md');
    expect(
      formatRepoPaths(
        'cd "/Users/k/Local Sites/x/workspace/.worktrees/hotel-booking-app/B-05/backend" && npx vitest run src/a.ts'
      )
    ).toBe('cd "backend" && npx vitest run src/a.ts');
    expect(formatRepoPaths('cat ../contracts/openapi.yaml')).toBe('cat ../contracts/openapi.yaml');
  });
});
