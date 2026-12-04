import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { REVIEW_CONFIG } from '../../config/review.config';
import { ReviewDialog } from './review-dialog';
import { ReviewDialogTexts } from '../../models/review-dialog-texts.model';
import { ReviewDraft } from '../../models/review-draft.model';
import { ReviewSubject } from '../../models/review-subject.model';

const TEXTS: ReviewDialogTexts = {
  title: 'Залишити відгук',
  lead: 'Оцініть ваше перебування',
  ratingLabel: 'Оцінка',
  ratingOf: (rating, stars) => `${rating}/${stars} зірок`,
  scoreOutOf: `з ${REVIEW_CONFIG.stars}`,
  lowRatingHint: 'Шкода, що вам не сподобалось. Розкажіть, що пішло не так.',
  commentLabel: 'Коментар',
  commentPlaceholder: 'Ваш коментар',
  send: 'Надіслати відгук',
};
const SUBJECT: ReviewSubject = {
  name: 'Forest Lodge',
  place: 'Яремче, Україна',
  photo: '/samples/cards/card-1.webp',
  score: 4.6,
};

@Component({
  imports: [ReviewDialog],
  template: `<ht-review-dialog
    [(visible)]="open"
    [subject]="subject"
    [texts]="texts"
    (submitted)="reviews.set([...reviews(), $event])"
  />`,
})
class Host {
  readonly open = signal(true);
  readonly subject = SUBJECT;
  readonly texts = TEXTS;
  readonly reviews = signal<ReviewDraft[]>([]);
}

describe('ReviewDialog', () => {
  let fixture: ComponentFixture<Host>;
  const findSend = () =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('button[type="submit"]')).find(
      button => button.textContent?.trim() === 'Надіслати відгук'
    );
  const findComment = () => document.querySelector<HTMLTextAreaElement>('textarea');

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('shows the reviewed hotel with its score', () => {
    expect(document.body.textContent).toContain('Forest Lodge');
    expect(document.body.textContent).toContain('Яремче, Україна');
    expect(document.body.textContent).toContain('4.6');
  });

  it('waits for stars or a comment before Send', () => {
    expect(document.body.textContent).toContain(TEXTS.ratingOf(0, REVIEW_CONFIG.stars));
    expect(findSend()?.disabled).toBe(true);
  });

  it('sends a comment alone, trimmed and without stars', async () => {
    const comment = findComment();
    if (comment) comment.value = '  Тихо й затишно  ';
    comment?.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    findSend()?.click();
    expect(fixture.componentInstance.reviews()).toEqual([
      { rating: null, comment: 'Тихо й затишно' },
    ]);
  });
});
