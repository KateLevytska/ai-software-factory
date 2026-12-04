import { describe, it, expect, beforeEach } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ToastService } from '../toast-service/toast-service';
import { RemovalQuestion } from './removal-question';

class FakeToast {
  readonly errors: { summary: string; detail?: string }[] = [];
  showError(summary: string, options: { detail?: string } = {}): void {
    this.errors.push({ summary, ...options });
  }
}

const CONFLICT = new HttpErrorResponse({ status: 409, error: { rule: 'BKG-RES-003' } });
const NOT_FOUND = new HttpErrorResponse({ status: 404 });
const buildRefusal = (error: HttpErrorResponse) => () => throwError(() => error);

describe('RemovalQuestion', () => {
  let toast: FakeToast;
  let goneCalls: number;
  let question: RemovalQuestion<string>;
  const buildTexts = () => ({
    byStatus: { 409: 'є бронювання', 404: 'вже немає' },
    fallback: 'збій',
  });

  beforeEach(() => {
    toast = new FakeToast();
    goneCalls = 0;
    TestBed.configureTestingModule({ providers: [{ provide: ToastService, useValue: toast }] });
    question = TestBed.runInInjectionContext(
      () => new RemovalQuestion<string>({ refusedTitle: 'Не видалено', gone: () => goneCalls++ })
    );
  });

  it('F-35 AC-5: asks about an item, and closing the question deletes nothing', () => {
    question.ask('Стандарт 101');
    expect(question.asking()).toBe(true);

    question.close(false);

    expect(question.asking()).toBe(false);
  });

  it('F-35 AC-5: deletes the asked item and tells the page, closing the question', () => {
    const deleted: string[] = [];
    question.ask('r-1');

    question.confirm(
      item => {
        deleted.push(item);
        return of(undefined);
      },
      buildTexts,
      item => deleted.push(`done ${item}`)
    );

    expect(deleted).toEqual(['r-1', 'done r-1']);
    expect(question.asking()).toBe(false);
  });

  it('F-35 AC-5 @BKG-RES-003: a 409 closes the question and says why in a toast', () => {
    question.ask('r-1');
    question.confirm(buildRefusal(CONFLICT), buildTexts, () => undefined);
    TestBed.tick();

    expect(toast.errors).toEqual([{ summary: 'Не видалено', detail: 'є бронювання' }]);
    expect(question.asking()).toBe(false);
    expect(goneCalls).toBe(0);
  });

  it('F-35 AC-5: a 404 says the item is gone and lets the page read its list again', () => {
    question.ask('r-1');
    question.confirm(buildRefusal(NOT_FOUND), buildTexts, () => undefined);
    TestBed.tick();

    expect(toast.errors[0]?.detail).toBe('вже немає');
    expect(goneCalls).toBe(1);
  });

  it('F-35 AC-5: while the request runs the question stays and a second press sends nothing', () => {
    const answer = new Subject<void>();
    let sent = 0;
    question.ask('r-1');
    const remove = () => {
      sent++;
      return answer;
    };
    const send = () => question.confirm(remove, buildTexts, () => undefined);

    send();
    send();
    question.close(false);

    expect(sent).toBe(1);
    expect(question.asking()).toBe(true);
  });
});
