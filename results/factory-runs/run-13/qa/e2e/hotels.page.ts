import { expect, type Locator, type Page } from '@playwright/test';
import { ChoicesPage } from './choices.page.ts';
import { buildStayFromNextMonth } from '../support/dates.ts';
import { HOTELS_TEXT, ListParam } from '../support/hotels-list-texts.ts';

/** The public list of hotels at /hotels: the search, the filters, the sort, the cards and the pager. */
export class HotelsPage {
  readonly heading: Locator;
  readonly destination: Locator;
  readonly dates: Locator;
  readonly guests: Locator;
  readonly moreGuests: Locator;
  readonly lessGuests: Locator;
  readonly search: Locator;
  readonly found: Locator;
  readonly sort: Locator;
  readonly priceTrigger: Locator;
  readonly priceDialog: Locator;
  readonly priceFrom: Locator;
  readonly priceTo: Locator;
  readonly priceReason: Locator;
  readonly amenities: Locator;
  readonly amenityList: Locator;
  readonly reset: Locator;
  readonly cards: Locator;
  readonly cardNames: Locator;
  readonly pager: Locator;
  readonly datePanel: Locator;
  readonly empty: Locator;
  readonly failed: Locator;
  private readonly choices: ChoicesPage;

  constructor(private readonly page: Page) {
    this.choices = new ChoicesPage(page);
    this.heading = page.getByRole('heading', { level: 1, name: HOTELS_TEXT.heading });
    this.destination = page.getByRole('combobox', { name: HOTELS_TEXT.destination });
    this.dates = page.getByRole('textbox', { name: HOTELS_TEXT.dates });
    this.guests = page.getByRole('group', { name: HOTELS_TEXT.guests });
    this.moreGuests = this.guests.getByRole('button', { name: HOTELS_TEXT.more });
    this.lessGuests = this.guests.getByRole('button', { name: HOTELS_TEXT.less });
    this.search = page.getByRole('button', { name: HOTELS_TEXT.search });
    this.found = page.getByRole('status').filter({ hasText: /Знайдено\s\d/ });
    this.sort = page.getByRole('combobox', { name: HOTELS_TEXT.sort });
    this.priceTrigger = page.getByRole('button', { name: HOTELS_TEXT.price });
    this.priceDialog = page.getByRole('dialog', { name: HOTELS_TEXT.price });
    this.priceFrom = this.priceDialog.getByRole('spinbutton', { name: HOTELS_TEXT.priceFrom });
    this.priceTo = this.priceDialog.getByRole('spinbutton', { name: HOTELS_TEXT.priceTo });
    this.priceReason = this.priceDialog
      .getByRole('alert')
      .filter({ hasText: HOTELS_TEXT.priceReason });
    this.amenities = page.getByRole('combobox', { name: HOTELS_TEXT.amenities });
    this.amenityList = page.getByRole('listbox');
    this.reset = page.getByRole('button', { name: HOTELS_TEXT.reset });
    this.cards = page.getByRole('article');
    this.cardNames = this.cards.getByRole('heading', { level: 3 });
    this.pager = page.getByRole('navigation', { name: HOTELS_TEXT.pager });
    this.datePanel = page.getByRole('dialog', { name: HOTELS_TEXT.datePanel });
    this.empty = page.getByRole('status').filter({ hasText: HOTELS_TEXT.emptyTitle });
    this.failed = page.getByRole('alert').filter({ hasText: HOTELS_TEXT.errorTitle });
  }

  /** Opens the list with the query chosen (everything chosen is in the address). */
  async open(query: Record<string, string | string[]> = {}): Promise<void> {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(query)) {
      for (const one of [value ?? []].flat()) params.append(name, one);
    }
    await this.page.goto(`/hotels?${params.toString()}`);
    await expect(this.heading).toBeVisible();
  }

  /** The query of the address now. */
  readQuery(): URLSearchParams {
    return new URL(this.page.url()).searchParams;
  }

  /** The card of a hotel, by its name. */
  locateCard(name: string): Locator {
    return this.cards.filter({ has: this.page.getByRole('heading', { level: 3, name }) });
  }

  /** Opens the list of a city and waits until it shows `count` cards. */
  async openCity(city: string, count: number): Promise<void> {
    await this.open({ [ListParam.City]: city });
    await expect(this.cards).toHaveCount(count);
  }

  /** The names of the cards shown, once the list holds exactly these, in this order. */
  async expectCards(names: string[]): Promise<void> {
    await expect(this.cardNames).toHaveText(names);
  }

  /** Opens the destination list (typing `typed` into it first, when given) and chooses a city or a hotel by the words of its option. */
  async chooseDestination(option: string, typed?: string): Promise<void> {
    await this.destination.click();
    if (typed !== undefined) await this.page.keyboard.type(typed);
    await this.page.getByRole('option', { name: option, exact: true }).click();
  }

  /** Chooses a way of sorting by the words of its option. */
  async chooseSort(option: string): Promise<void> {
    await this.sort.click();
    await this.page.getByRole('option', { name: option, exact: true }).click();
  }

  /** Opens the calendar of the dates field. */
  async openCalendar(): Promise<Locator> {
    await this.dates.click();
    await expect(this.datePanel).toBeVisible();
    return this.datePanel;
  }

  /** Presses the first day of next month and the day `nights` later in the calendar, then Apply. */
  async chooseStayNextMonth(nights: number): Promise<void> {
    const days = buildStayFromNextMonth(nights);
    const panel = await this.openCalendar();
    await this.choices.showNextMonth(panel);
    await this.choices.locateDay(panel, days.startDay).click();
    await this.choices.locateDay(panel, days.endDay).click();
    await panel.getByRole('button', { name: HOTELS_TEXT.apply }).click();
  }

  /** Types a price range into the price popover (opens it first). */
  async enterPrice(from: string, to: string): Promise<void> {
    await this.priceTrigger.click();
    await this.priceFrom.fill(from);
    await this.priceTo.fill(to);
    await this.priceTo.press('Tab');
  }

  /** Chooses amenities by their words in the amenities list, then closes the list. */
  async chooseAmenities(words: string[]): Promise<void> {
    await this.page.getByText(HOTELS_TEXT.amenities, { exact: true }).first().click();
    for (const word of words) await this.page.getByRole('option', { name: word }).click();
    await this.page.keyboard.press('Escape');
    await expect(this.amenityList).toHaveCount(0);
  }
}
