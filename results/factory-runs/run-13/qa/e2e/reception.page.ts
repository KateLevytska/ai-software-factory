import { expect, type Locator, type Page } from '@playwright/test';
import type { TestUser } from '../support/accounts.ts';
import type { DeskAnswer, GuestBooking } from '../support/desk-answers.ts';
import {
  ANSWER_FORMS,
  CloseWay,
  DESK_ANSWER_TEXT,
  type AnswerForm,
} from '../support/desk-answers-texts.ts';
import { CLOSE_NAME } from '../support/dialog-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { RECEPTION_TEXT } from '../support/reception-texts.ts';
import { pickStayInCalendar } from '../support/stay-calendar.ts';
import { PAGER_NAME } from '../support/tables-texts.ts';
import { SignInPage } from './sign-in.page.ts';

/** A corner of the page that no dialog covers: a click there is a click on the dialog's mask. */
const OUTSIDE_CLICK = { x: 2, y: 2 };

/** A period field and the calendar it opens: the page's own, or the one inside another dialog. */
export interface PeriodField {
  field: Locator;
  panel: Locator;
}

/** The receptionist's page `/reception`: its filter, its count, its cards, the answers a card offers and the states around them. */
export class ReceptionPage {
  readonly heading: Locator;
  readonly period: Locator;
  readonly guest: Locator;
  readonly search: Locator;
  readonly count: Locator;
  readonly cards: Locator;
  readonly error: Locator;
  readonly empty: Locator;
  readonly all: Locator;
  readonly filterBar: Locator;
  readonly hotelFilter: Locator;
  readonly resetButton: Locator;
  readonly retryButton: Locator;
  readonly nextPage: Locator;
  readonly pager: Locator;
  private readonly roomField: Locator;
  private readonly statesField: Locator;
  private readonly settled: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1 });
    this.period = page.getByRole('textbox', { name: RECEPTION_TEXT.periodLabel });
    this.roomField = page.getByText(RECEPTION_TEXT.roomLabel, { exact: true });
    this.statesField = page.getByText(RECEPTION_TEXT.statesLabel, { exact: true });
    this.guest = page.getByRole('textbox', { name: RECEPTION_TEXT.guestLabel });
    this.search = page.getByRole('button', { name: RECEPTION_TEXT.search });
    this.count = page.getByRole('status').first();
    this.cards = page.getByRole('article');
    this.error = page.getByRole('alert');
    this.empty = page.getByRole('heading', { level: 2, name: RECEPTION_TEXT.emptyTitle });
    this.all = page.getByRole('link', { name: RECEPTION_TEXT.all });
    this.filterBar = page.getByRole('search');
    this.hotelFilter = this.filterBar.getByText(RECEPTION_TEXT.hotelLabel, { exact: true });
    this.resetButton = page.getByRole('button', { name: RECEPTION_TEXT.reset });
    this.retryButton = page.getByRole('button', { name: RECEPTION_TEXT.retry });
    this.nextPage = page.getByRole('button', { name: RECEPTION_TEXT.nextPage });
    this.pager = page.getByRole('navigation', { name: PAGER_NAME });
    this.settled = this.count.or(this.error);
  }

  /** Opens `/reception` with the query the page's URL carries and waits until it shows a count or an error. */
  async open(query: URLSearchParams = new URLSearchParams()): Promise<void> {
    const text = query.toString();
    await this.page.goto(text ? `${AppRoute.Reception}?${text}` : AppRoute.Reception);
    await expect(this.heading).toBeVisible();
    await expect(this.settled).toBeVisible();
  }

  /** Signs the receptionist in through `/login` as a person does and opens their desk. */
  async signInAndOpen(user: Pick<TestUser, 'email' | 'password'>): Promise<void> {
    const signIn = new SignInPage(this.page);
    await signIn.open();
    await signIn.signIn(user);
    await signIn.waitToLeave();
    await this.page.goto(AppRoute.Reception);
    await expect(this.heading).toBeVisible();
  }

  /** The names and values of the page's URL query. */
  readQuery(): URLSearchParams {
    return new URL(this.page.url()).searchParams;
  }

  /** The card whose text holds `text`. */
  locateCard(text: string | RegExp): Locator {
    return this.cards.filter({ hasText: text });
  }

  /** The card of a booking, found by the unique last name of its customer. */
  locateBookingCard(booking: GuestBooking): Locator {
    return this.locateCard(booking.lastName);
  }

  /** The card's own «Підтвердити»: its name carries the guest's name («Підтвердити: Qa Koval»). */
  locateConfirmButton(booking: GuestBooking): Locator {
    const name = `${DESK_ANSWER_TEXT.confirmButton}: ${booking.firstName} ${booking.lastName}`;
    return this.locateBookingCard(booking).getByRole('button', { name, exact: true });
  }

  /** The «Інші дії» button of a card, which opens its menu of the other answers. */
  locateMoreButton(booking: GuestBooking): Locator {
    return this.locateBookingCard(booking).getByRole('button', {
      name: DESK_ANSWER_TEXT.moreButton,
    });
  }

  /** The menu a card's «Ще» opened. */
  locateMenu(): Locator {
    return this.page.getByRole('menu');
  }

  /** The question of an answer, a dialog told apart by its title. */
  locateDialog(form: AnswerForm): Locator {
    return this.page.getByRole('dialog', { name: form.title });
  }

  /** The reason field of the rejection's question. */
  locateReasonField(form: AnswerForm): Locator {
    return this.locateDialog(form).getByRole('textbox', { name: DESK_ANSWER_TEXT.reasonLabel });
  }

  /** The button of the question that sends the answer. */
  locateActionButton(form: AnswerForm): Locator {
    return this.locateDialog(form).getByRole('button', { name: form.action, exact: true });
  }

  /** The toast that tells an answer was sent, by its title. */
  locateToast(title: string): Locator {
    return this.page.getByRole('status').filter({ hasText: title });
  }

  /** The error toast that says someone answered the booking first. */
  locateConflictToast(): Locator {
    return this.page.getByRole('alert').filter({ hasText: DESK_ANSWER_TEXT.conflictTitle });
  }

  /** The state in words a card shows. */
  locateState(booking: GuestBooking, words: string): Locator {
    return this.locateBookingCard(booking).getByText(words, { exact: true });
  }

  /** Presses the card's way to the question of an answer and waits until the question is open. */
  async openQuestion(booking: GuestBooking, form: AnswerForm): Promise<void> {
    if (form.menuItem === null) {
      await this.locateConfirmButton(booking).click();
    } else {
      await this.locateMoreButton(booking).click();
      await this.locateMenu().getByRole('menuitem', { name: form.menuItem, exact: true }).click();
    }
    await expect(this.locateDialog(form)).toBeVisible();
  }

  /** Closes the question without answering, the way the person chooses, and waits until it is gone. */
  async closeQuestion(form: AnswerForm, way: CloseWay): Promise<void> {
    const dialog = this.locateDialog(form);
    if (way === CloseWay.Cancel)
      await dialog.getByRole('button', { name: DESK_ANSWER_TEXT.cancel, exact: true }).click();
    if (way === CloseWay.Cross)
      await dialog.getByRole('button', { name: CLOSE_NAME, exact: true }).click();
    if (way === CloseWay.Escape) await this.page.keyboard.press('Escape');
    if (way === CloseWay.Outside) await this.page.mouse.click(OUTSIDE_CLICK.x, OUTSIDE_CLICK.y);
    await expect(dialog).toBeHidden();
  }

  /** Asks the question of an answer, types the reason when the answer needs one, and presses its action. */
  async answer(booking: GuestBooking, answer: DeskAnswer, reason?: string): Promise<void> {
    const form = ANSWER_FORMS[answer];
    await this.openQuestion(booking, form);
    if (reason !== undefined) await this.locateReasonField(form).fill(reason);
    await this.locateActionButton(form).click();
  }

  /** Types the guest's name or phone. */
  async typeGuest(text: string): Promise<void> {
    await this.guest.fill(text);
  }

  /** Chooses a room from the room filter by its name. */
  async chooseRoom(name: string): Promise<void> {
    await this.roomField.click();
    await this.page.getByRole('option', { name }).click();
    await this.page.keyboard.press('Escape');
  }

  /** Chooses the states of the filter by their words, one after another. */
  async chooseStates(words: string[]): Promise<void> {
    await this.statesField.click();
    for (const word of words) await this.page.getByRole('option', { name: word }).click();
    await this.page.keyboard.press('Escape');
  }

  /** Chooses a period in the calendar: its first day, then its last, then «Застосувати» (which stays disabled until both days are chosen). */
  async choosePeriod(
    from: string,
    to: string,
    where: PeriodField = this.buildPageField()
  ): Promise<void> {
    await where.field.click();
    await pickStayInCalendar(where.panel, from, to);
  }

  /** The page's own period field and its calendar (the only dialog open). */
  private buildPageField(): PeriodField {
    return { field: this.period, panel: this.page.getByRole('dialog') };
  }

  /** Presses «Знайти» and waits until the page shows a count or an error again. */
  async submitSearch(): Promise<void> {
    await this.search.click();
    await expect(this.settled).toBeVisible();
  }
}

/** The button of a card whose name starts with `word` («Змінити», «Скасувати»): a card's buttons name the guest after it («Змінити: Олена Іваненко»). */
export function locateCardAction(card: Locator, word: string): Locator {
  return card.getByRole('button', { name: new RegExp(`^${word}`) });
}
