import { describe, it, expect } from 'vitest';
import { Resource } from '@angular/core';
import { LoadStatus } from '@shared/models/load-status.enum';
import { chooseResourceStatus } from './choose-resource-status.util';

const buildResource = (loading: boolean, error: Error | undefined): Resource<unknown> =>
  ({ isLoading: () => loading, error: () => error }) as unknown as Resource<unknown>;

describe('chooseResourceStatus', () => {
  it('reads a resource as loading, failed, empty or ready', () => {
    expect(chooseResourceStatus(buildResource(true, undefined), false)).toBe(LoadStatus.Loading);
    expect(chooseResourceStatus(buildResource(false, new Error('x')), false)).toBe(
      LoadStatus.Failed
    );
    expect(chooseResourceStatus(buildResource(false, undefined), true)).toBe(LoadStatus.Empty);
    expect(chooseResourceStatus(buildResource(false, undefined), false)).toBe(LoadStatus.Ready);
  });
});
