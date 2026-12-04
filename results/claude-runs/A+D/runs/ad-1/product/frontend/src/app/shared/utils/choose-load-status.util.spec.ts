import { describe, it, expect } from 'vitest';
import { LoadStatus } from '@shared/models/load-status.enum';
import { chooseLoadStatus } from './choose-load-status.util';

describe('chooseLoadStatus', () => {
  it('loading first, then failed, then empty or ready', () => {
    expect(chooseLoadStatus({ loading: true, failed: true, empty: true })).toBe(LoadStatus.Loading);
    expect(chooseLoadStatus({ loading: false, failed: true, empty: true })).toBe(LoadStatus.Failed);
    expect(chooseLoadStatus({ loading: false, failed: false, empty: true })).toBe(LoadStatus.Empty);
    expect(chooseLoadStatus({ loading: false, failed: false, empty: false })).toBe(
      LoadStatus.Ready
    );
  });
});
