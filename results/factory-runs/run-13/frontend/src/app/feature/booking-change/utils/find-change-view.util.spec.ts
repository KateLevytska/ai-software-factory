import { describe, it, expect } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeView } from '../models/change-view.enum';
import { findChangeView, type ChangeReading } from './find-change-view.util';

const buildReading = (overrides: Partial<ChangeReading> = {}): ChangeReading => ({
  windowRefused: false,
  loading: false,
  error: null,
  loaded: true,
  canChange: true,
  ...overrides,
});

describe('findChangeView', () => {
  it('F-31 AC-2: a read booking that may be changed shows the form', () => {
    expect(findChangeView(buildReading())).toBe(ChangeView.Form);
  });

  it('F-31 AC-3: a booking that may not be changed, or a change refused for the window, shows the closed window @BKG-LC-002', () => {
    expect(findChangeView(buildReading({ canChange: false }))).toBe(ChangeView.WindowClosed);
    expect(findChangeView(buildReading({ windowRefused: true, loading: true }))).toBe(
      ChangeView.WindowClosed
    );
  });

  it('F-31 AC-1: loading, a booking not read yet, a 404 and another failure each have their view', () => {
    expect(findChangeView(buildReading({ loading: true }))).toBe(ChangeView.Loading);
    expect(findChangeView(buildReading({ loaded: false }))).toBe(ChangeView.Loading);
    expect(findChangeView(buildReading({ error: new HttpErrorResponse({ status: 404 }) }))).toBe(
      ChangeView.NotFound
    );
    expect(findChangeView(buildReading({ error: new HttpErrorResponse({ status: 500 }) }))).toBe(
      ChangeView.Error
    );
  });
});
