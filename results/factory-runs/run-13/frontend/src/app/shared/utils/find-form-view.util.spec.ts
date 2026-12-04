import { describe, it, expect } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { FormView } from '@shared/models/form-view.enum';
import { findFormView } from './find-form-view.util';

const READ = {
  creating: false,
  parentGone: false,
  loading: false,
  error: undefined,
  hasValue: true,
};

describe('findFormView', () => {
  it('F-35 AC-2: a new record has its form, unless its hotel is gone', () => {
    expect(findFormView({ ...READ, creating: true, hasValue: false })).toBe(FormView.Form);
    expect(findFormView({ ...READ, creating: true, parentGone: true })).toBe(FormView.NotFound);
  });

  it('F-35 AC-2: an existing record is loading while it is read, then its form', () => {
    expect(findFormView({ ...READ, loading: true, hasValue: false })).toBe(FormView.Loading);
    expect(findFormView({ ...READ, hasValue: false })).toBe(FormView.Loading);
    expect(findFormView(READ)).toBe(FormView.Form);
  });

  it('F-35 AC-1: a 404 is «not found», any other failure is the failed read, and a retry shows its loading first', () => {
    const gone = new HttpErrorResponse({ status: 404 });
    const broken = new HttpErrorResponse({ status: 500 });

    expect(findFormView({ ...READ, error: gone, hasValue: false })).toBe(FormView.NotFound);
    expect(findFormView({ ...READ, error: broken, hasValue: false })).toBe(FormView.Error);
    expect(findFormView({ ...READ, error: broken, loading: true, hasValue: false })).toBe(
      FormView.Loading
    );
  });
});
