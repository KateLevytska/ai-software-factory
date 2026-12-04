import { describe, it, expect } from 'vitest';
import { ListView } from '@shared/models/list-view.enum';
import { findListView } from './find-list-view.util';

describe('findListView', () => {
  it('F-36 AC-1: a retry shows its loading before the old error', () => {
    expect(findListView({ loading: true, failed: true, total: undefined })).toBe(ListView.Loading);
  });

  it('F-36 AC-1: a failed request is the error, with no answer it is still loading', () => {
    expect(findListView({ loading: false, failed: true, total: undefined })).toBe(ListView.Error);
    expect(findListView({ loading: false, failed: false, total: undefined })).toBe(
      ListView.Loading
    );
  });

  it('F-36 AC-1: an answer with nothing in it is empty, with items it is the list', () => {
    expect(findListView({ loading: false, failed: false, total: 0 })).toBe(ListView.Empty);
    expect(findListView({ loading: false, failed: false, total: 3 })).toBe(ListView.Loaded);
  });
});
