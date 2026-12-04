import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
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
});
