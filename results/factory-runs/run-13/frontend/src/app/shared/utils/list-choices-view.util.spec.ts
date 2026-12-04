import { describe, it, expect } from 'vitest';
import { ListView } from '@shared/models/list-view.enum';
import { listChoicesView } from './list-choices-view.util';

const buildResource = (loading: boolean, error: unknown, hasValue: boolean) => ({
  isLoading: () => loading,
  error: () => error,
  hasValue: () => hasValue,
});

describe('listChoicesView', () => {
  it('F-26 AC-2: says loading while the choices are read, also on a retry that still holds the old error', () => {
    expect(listChoicesView(buildResource(true, new Error('x'), false), [])).toBe(ListView.Loading);
  });

  it('F-26 AC-2: says a failed read, nothing free, or the choices', () => {
    expect(listChoicesView(buildResource(false, new Error('x'), false), [])).toBe(ListView.Error);
    expect(listChoicesView(buildResource(false, undefined, true), [])).toBe(ListView.Empty);
    expect(listChoicesView(buildResource(false, undefined, true), [1])).toBe(ListView.Loaded);
  });
});
