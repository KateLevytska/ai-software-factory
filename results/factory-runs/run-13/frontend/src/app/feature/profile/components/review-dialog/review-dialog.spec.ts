import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import type { ScoreText } from '@shared/models/score-text.model';
import type { ReviewChange } from '../../models/my-bookings.model';
import { ReviewDialogView } from '../../models/review-dialog-view.enum';
import { ReviewDialog } from './review-dialog';

@Component({
  imports: [ReviewDialog],
  template: `<ht-review-dialog
    [(open)]="open"
    [bookingId]="bookingId()"
    hotelName="Forest Lodge"
    place="Яремче, Україна"
    [score]="score()"
    [view]="view()"
    [busy]="busy()"
    [failure]="failure()"
    (submitted)="sent.push($event)"
  />`,
})
class Host {
  readonly open = signal(true);
  readonly bookingId = signal('b-1');
  readonly score = signal<ScoreText | null>(null);
  readonly view = signal(ReviewDialogView.Form);
  readonly busy = signal(false);
  readonly failure = signal<string | null>(null);
  readonly sent: ReviewChange[] = [];
}

describe('ReviewDialog', () => {
  let fixture: ComponentFixture<Host>;

  const findDialog = () => document.body.querySelector('[role="dialog"]') as HTMLElement;
  const send = () =>
    [...findDialog().querySelectorAll('button')].find(
      button => button.textContent.trim() === 'Надіслати'
    );
  const findStar = (stars: number) =>
    findDialog().querySelector(
      `button[role="radio"][aria-label="${stars} із ${PRODUCT_CONFIG.fields.ratingMax}"]`
    ) as HTMLButtonElement;
  const comment = () => findDialog().querySelector('textarea') as HTMLTextAreaElement;
  const refresh = async () => {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  };
  const type = async (text: string) => {
    comment().value = text;
    comment().dispatchEvent(new Event('input'));
    await refresh();
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({}).compileComponents();
    fixture = TestBed.createComponent(Host);
    await refresh();
  });

  it('F-27 AC-2: shows the hotel, its place and score and as many stars as the rating scale has @BKG-REV-001', async () => {
    fixture.componentInstance.score.set({
      valueText: '4,6',
      word: 'Чудово',
      countText: '12 відгуків',
    });
    await refresh();
    const text = findDialog().textContent;
    expect(text).toContain('Forest Lodge');
    expect(text).toContain('Яремче, Україна');
    expect(text).toContain('4,6');
    expect(findDialog().querySelectorAll('button[role="radio"]').length).toBe(
      PRODUCT_CONFIG.fields.ratingMax
    );
  });

  it('F-27 AC-3: keeps the action disabled while there are neither stars nor a comment @BKG-REV-001', async () => {
    expect(send()?.disabled).toBe(true);
    send()?.click();
    await refresh();
    expect(fixture.componentInstance.sent).toEqual([]);
    await type('   ');
    expect(send()?.disabled).toBe(true);
  });

  it('F-27 AC-3: sends the stars alone @BKG-REV-001', async () => {
    findStar(4).click();
    await refresh();
    expect(send()?.disabled).toBe(false);
    send()?.click();
    await refresh();
    expect(fixture.componentInstance.sent).toEqual([{ rating: 4, comment: '' }]);
  });

  it('F-27 AC-3: sends the comment alone @BKG-REV-001', async () => {
    await type('Тихо й чисто');
    send()?.click();
    await refresh();
    expect(fixture.componentInstance.sent).toEqual([{ rating: null, comment: 'Тихо й чисто' }]);
  });

  it('F-27 AC-2: apologises at 1–2 stars and not at 3 @BKG-REV-001', async () => {
    findStar(2).click();
    await refresh();
    expect(findDialog().textContent).toContain('Шкода, що відпочинок не вдався');
    findStar(3).click();
    await refresh();
    expect(findDialog().textContent).not.toContain('Шкода, що відпочинок не вдався');
  });

  it('F-27 AC-2: counts the comment to its limit and says when it is reached @BKG-REV-001', async () => {
    const limit = PRODUCT_CONFIG.domain.reviews.commentMaxLength;
    await type('а'.repeat(limit));
    expect(findDialog().textContent).toContain(`${limit} / ${limit}`);
    expect(findDialog().textContent).toContain('Досягнуто межі');
  });

  it('F-27 AC-3: shows a failure and keeps what was typed for another try', async () => {
    await type('Тихо');
    fixture.componentInstance.failure.set('Перевірте з’єднання');
    await refresh();
    expect(findDialog().textContent).toContain('Відгук не надіслано');
    expect(comment().value).toBe('Тихо');
  });

  it('F-27 AC-1: is busy and cannot be sent twice while the request runs', async () => {
    findStar(5).click();
    fixture.componentInstance.busy.set(true);
    await refresh();
    expect(send()?.disabled).toBe(true);
    send()?.click();
    await refresh();
    expect(fixture.componentInstance.sent).toEqual([]);
  });

  it('F-27 AC-3: says the review cannot be left on a 409 and offers only to close @BKG-REV-001', async () => {
    fixture.componentInstance.view.set(ReviewDialogView.Conflict);
    await refresh();
    expect(findDialog().textContent).toContain('Відгук залишити не можна');
    expect(findDialog().querySelector('textarea')).toBeNull();
    const close = [...findDialog().querySelectorAll('button')].find(
      button => button.textContent.trim() === 'Закрити'
    );
    close?.click();
    await refresh();
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('F-27 AC-2: opens empty for another booking', async () => {
    await type('Тихо');
    fixture.componentInstance.bookingId.set('b-2');
    await refresh();
    expect(comment().value).toBe('');
    expect(send()?.disabled).toBe(true);
  });
});
