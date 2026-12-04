import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Subject, throwError } from 'rxjs';
import { RequestState } from './request-state';

const TEXTS = { fallback: 'Не вдалося зберегти.' };

describe('RequestState', () => {
  const create = () => TestBed.runInInjectionContext(() => new RequestState());

  it('is busy while the request runs and sends nothing twice', () => {
    const state = create();
    const answer = new Subject<string>();
    let done = '';
    state.run(answer, { texts: TEXTS, done: value => (done = value) });
    state.run(answer, { texts: TEXTS, done: () => (done = 'twice') });
    expect(state.busy()).toBe(true);
    answer.next('ok');
    expect(state.busy()).toBe(false);
    expect(done).toBe('ok');
  });

  it("puts the server's field errors on their fields, else one message in the page's words", () => {
    const state = create();
    const problem = { errors: [{ field: 'email', message: 'Taken' }] };
    state.run(
      throwError(() => new HttpErrorResponse({ status: 422, error: problem })),
      { texts: TEXTS }
    );
    expect(state.fieldErrors()).toEqual({ email: 'Taken' });
    expect(state.message()).toBeNull();
    state.run(
      throwError(() => new HttpErrorResponse({ status: 500, error: { detail: 'stack' } })),
      { texts: TEXTS }
    );
    expect(state.message()).toBe('Не вдалося зберегти.');
  });

  it('F-14 AC-3: keeps the failure for a page whose text names a number of it, and clears it on the next run', () => {
    const state = create();
    state.run(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            headers: new HttpHeaders({ 'X-Sign-In-Attempts-Left': '2' }),
          })
      ),
      { texts: TEXTS }
    );
    expect(state.error()?.status).toBe(401);
    expect(state.error()?.attemptsLeft).toBe(2);
    state.run(new Subject<string>(), { texts: TEXTS });
    expect(state.error()).toBeNull();
  });

  it('F-26 AC-4: tells the page what failed, so it can read the data again or close its dialog', () => {
    const state = create();
    const failures: number[] = [];
    state.run(
      throwError(() => new HttpErrorResponse({ status: 409, error: { rule: 'BKG-LC-002' } })),
      { texts: TEXTS, failed: error => failures.push(error.status) }
    );
    expect(failures).toEqual([409]);
    expect(state.message()).toBe(TEXTS.fallback);
  });

  it('F-26 AC-5: reset forgets the last failure so the next question does not show it', () => {
    const state = create();
    state.run(
      throwError(() => new HttpErrorResponse({ status: 409, error: { rule: 'BKG-LC-002' } })),
      { texts: TEXTS }
    );
    expect(state.message()).toBe(TEXTS.fallback);
    state.reset();
    expect(state.message()).toBeNull();
    expect(state.error()).toBeNull();
  });
});
