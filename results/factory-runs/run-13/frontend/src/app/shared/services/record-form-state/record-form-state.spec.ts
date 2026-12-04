import { describe, it, expect, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Subject } from 'rxjs';
import type { AppError } from '@core/errors/app-error.model';
import { RecordFormState } from './record-form-state';

interface Values {
  readonly name: string;
}
const OPENED: Values = { name: 'Стандарт 101' };

describe('RecordFormState', () => {
  const model = signal<Values>(OPENED);
  let state: RecordFormState<Values, Record<string, string>>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    model.set(OPENED);
    state = TestBed.runInInjectionContext(
      () =>
        new RecordFormState<Values, Record<string, string>>({
          storedPhotos: signal([]),
          initial: signal(OPENED),
          model,
          isSame: (first, second) => first.name === second.name,
          describeRefusals: (error: AppError | null, sent): Record<string, string> =>
            error !== null && sent !== null ? { name: sent.name } : {},
          failureText: 'Значення збережено у формі.',
        })
    );
  });

  it('F-35 AC-3: leaving an untouched form asks nothing, leaving a changed one asks first', async () => {
    expect(state.confirmLeave()).toBe(true);

    model.set({ name: 'Стандарт 102' });
    const answer = state.confirmLeave();
    expect(state.leaving.open()).toBe(true);
    state.leaving.answer(false);

    expect(await answer).toBe(false);
  });

  it('F-35 AC-3: once the save went through nothing is unsaved, even though the form holds new values', () => {
    model.set({ name: 'Стандарт 102' });

    state.markSaved();

    expect(state.confirmLeave()).toBe(true);
  });

  it('F-35 AC-3: the status is busy while the request runs, and says nothing while nothing failed', () => {
    const request = new Subject<void>();
    state.saving.run(request, { texts: { fallback: 'збій' } });

    expect(state.saveStatus()).toEqual({ pending: true, failure: null });
  });

  it('F-35 AC-3: a failed save is described by the values that were sent, and a refusal no field explains gets the form’s words', () => {
    state.markSent(OPENED);
    const failed = new Subject<void>();
    state.saving.run(failed, { texts: { fallback: 'Не вдалося зберегти.' } });
    failed.error({ status: 500 });

    expect(state.refusals()).toEqual({ name: 'Стандарт 101' });
    expect(state.saveStatus().failure).toBe('Не вдалося зберегти.');
  });
});
