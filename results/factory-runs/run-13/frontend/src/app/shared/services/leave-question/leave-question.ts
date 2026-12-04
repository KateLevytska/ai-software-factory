import { signal } from '@angular/core';

/**
 * The question a form asks before it is left with unsaved changes (AC-5): the page opens its
 * `ht-confirm-dialog` while `open()` and passes the person's answer on. `ask()` resolves to whether to
 * leave — «Вийти» leaves; «Залишитись», ×, Escape and a click outside stay, so the values are kept.
 */
export class LeaveQuestion {
  private readonly openState = signal(false);
  private waiting: Promise<boolean> | null = null;
  private resolveAnswer: ((leave: boolean) => void) | null = null;

  /** The question is on the screen. */
  readonly open = this.openState.asReadonly();

  ask(): Promise<boolean> {
    this.waiting ??= new Promise<boolean>(resolve => {
      this.resolveAnswer = resolve;
      this.openState.set(true);
    });
    return this.waiting;
  }

  /** The route guard's answer: a form with unsaved changes asks first, one without leaves at once. */
  guard(dirty: boolean): boolean | Promise<boolean> {
    return dirty ? this.ask() : true;
  }

  /** The person's answer: true leaves, false stays. */
  answer(leave: boolean): void {
    this.openState.set(false);
    this.resolveAnswer?.(leave);
    this.resolveAnswer = null;
    this.waiting = null;
  }

  /** The dialog closed itself (×, Escape, a click outside, «Залишитись»): the form stays. */
  close(open: boolean): void {
    if (!open && this.openState()) this.answer(false);
  }
}
