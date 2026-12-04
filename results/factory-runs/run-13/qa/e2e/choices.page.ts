import { expect, type Locator, type Page } from '@playwright/test';
import { GALLERY_HEADING } from '../support/design-system-texts.ts';
import {
  CHOICE_LABELS,
  CHOICE_STATES,
  ChoiceSection,
  ChoiceState,
  DATE_NEXT_MONTH,
  DATE_PANEL_NAME,
  DAY_NAME,
  MULTISELECT_FILLED_VALUE,
  MULTISELECT_VALUE_STATES,
  PLAIN_BOX,
  PLAIN_LABEL,
  SEARCH_BOX,
  SEARCH_LABEL,
  SelectVariant,
} from '../support/choice-texts.ts';
import { GalleryRoute } from '../support/routes.ts';

const CLOSE_WAIT_MS = 500;
/** The lists of the select's variants that the gallery draws open, in their order after the `open` list. */
const SEARCH_LIST_PLACES: Record<SelectVariant, number> = {
  [SelectVariant.Search]: 1,
  [SelectVariant.SearchPlain]: 2,
  [SelectVariant.SearchEmpty]: 3,
};
const FIRST_SEARCH_BOX = 0;
const SECOND_SEARCH_BOX = 1; // `search-empty` is drawn after `search`, both named the same

/** The choice fields of the gallery at /design-system: the select, the multiselect and the date range. */
export class ChoicesPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto(GalleryRoute.DesignSystem);
    await expect(this.page.getByRole('heading', { level: 1, name: GALLERY_HEADING })).toBeVisible();
    await expect(this.locateSection(ChoiceSection.Select)).toBeVisible();
  }

  locateSection(section: ChoiceSection): Locator {
    return this.page.getByRole('region', { name: section });
  }

  /** The heading of a state or variant of a component's section (every variant is shown under its own h3). */
  locateStateHeading(section: ChoiceSection, state: ChoiceState | SelectVariant): Locator {
    return this.locateSection(section).getByRole('heading', { level: 3, name: state, exact: true });
  }

  /** The field of the section drawn in a state: the fields stand in the order of `CHOICE_STATES`. */
  locateField(section: ChoiceSection, state: ChoiceState): Locator {
    const name = CHOICE_LABELS[section];
    const role = section === ChoiceSection.DateRange ? 'textbox' : 'combobox';
    return this.locateSection(section)
      .getByRole(role, { name, exact: true })
      .nth(CHOICE_STATES.indexOf(state));
  }

  /**
   * What a person sees of a field in a state: the field itself, except the multiselect, whose own
   * combobox is a hidden input and whose chosen values are the words next to it.
   */
  locateFieldFace(section: ChoiceSection, state: ChoiceState): Locator {
    if (section === ChoiceSection.Multiselect) {
      return this.locateSection(section)
        .getByText(MULTISELECT_FILLED_VALUE)
        .nth(MULTISELECT_VALUE_STATES.indexOf(state));
    }
    return this.locateField(section, state);
  }

  /** The month a calendar shows (its title is a button the library keeps disabled). */
  locateMonthTitle(panel: Locator): Locator {
    return panel.getByRole('button', { disabled: true }).first();
  }

  /** Shows the month after the one a calendar shows, once its title has changed. */
  async showNextMonth(panel: Locator): Promise<void> {
    const title = this.locateMonthTitle(panel);
    const before = await title.textContent();
    await panel.getByRole('button', { name: DATE_NEXT_MONTH }).click();
    await expect(title).not.toHaveText(before ?? '');
  }

  /** Opens the gallery and returns the calendar it draws open, showing next month (no day of it is past). */
  async openCalendarAtNextMonth(): Promise<Locator> {
    await this.open();
    const panel = this.locateOpenDatePanel();
    await this.showNextMonth(panel);
    return panel;
  }

  /**
   * What a person presses to open the empty field of a section. The multiselect's own combobox is a
   * hidden input that only the keyboard reaches, so a click goes to the words the field shows.
   */
  locateEmptyTrigger(section: ChoiceSection): Locator {
    if (section === ChoiceSection.Multiselect) {
      return this.locateSection(section).getByText(CHOICE_LABELS[section], { exact: true }).first();
    }
    return this.locateField(section, ChoiceState.Empty);
  }

  /** The error lines the section shows now (`role="alert"`). */
  locateErrors(section: ChoiceSection): Locator {
    return this.locateSection(section).getByRole('alert');
  }

  /** How many lists of options the page has now: the ones the gallery draws open and the one a person opened. */
  async countLists(): Promise<number> {
    return this.page.getByRole('listbox').count();
  }

  /**
   * The list of options a person opened, once the page shows it. The panel of a field is added at
   * the end of the page and the lists the gallery draws open may close when it opens, so the page's
   * count of lists changes (it never stays at `before`); the list opened last is the field's own.
   */
  async waitForOpenedList(before: number): Promise<Locator> {
    const lists = this.page.getByRole('listbox');
    await expect(lists).not.toHaveCount(before);
    return lists.last();
  }

  /** The options of the select's `search` or `search-plain` variant, open when the gallery loads. */
  locateSearchList(variant: SelectVariant): Locator {
    return this.locateSection(ChoiceSection.Select)
      .getByRole('listbox')
      .nth(SEARCH_LIST_PLACES[variant]);
  }

  /** The search field of a variant: `search` and `search-empty` share a name, so the place picks it. */
  locateSearchBox(variant: SelectVariant): Locator {
    const name = variant === SelectVariant.SearchPlain ? PLAIN_BOX : SEARCH_BOX;
    return this.locateSection(ChoiceSection.Select)
      .getByRole('searchbox', { name })
      .nth(variant === SelectVariant.SearchEmpty ? SECOND_SEARCH_BOX : FIRST_SEARCH_BOX);
  }

  /** The select (combobox) of a variant: `search` and `search-empty` share a name, so the place picks it. */
  locateSearchField(variant: SelectVariant): Locator {
    const name = variant === SelectVariant.SearchPlain ? PLAIN_LABEL : SEARCH_LABEL;
    return this.locateSection(ChoiceSection.Select)
      .getByRole('combobox', { name, exact: true })
      .nth(variant === SelectVariant.SearchEmpty ? SECOND_SEARCH_BOX : FIRST_SEARCH_BOX);
  }

  /** The calendar panels on the page: the one the gallery draws open and the ones a person opens. */
  locateDatePanels(): Locator {
    return this.page.getByRole('dialog', { name: DATE_PANEL_NAME });
  }

  /** The calendar the gallery draws open (before anything else is opened it is the only one). */
  locateOpenDatePanel(): Locator {
    return this.locateSection(ChoiceSection.DateRange).getByRole('dialog', {
      name: DATE_PANEL_NAME,
    });
  }

  /** A day of the month a panel shows, by its number (the days of the other months have no number). */
  locateDay(panel: Locator, day: number): Locator {
    return panel
      .getByRole('gridcell', { name: new RegExp(`\\b${day}, \\d{4}$`) })
      .filter({ hasText: /\d/ });
  }

  /** The days of a panel that are the chosen start or end (a day inside the range is not). */
  locateChosenDays(panel: Locator): Locator {
    return panel.getByRole('gridcell', { selected: true });
  }

  /** The summary line of a panel («3 ночі · 10 – 13», or the prompt while no range is chosen). */
  locateSummary(panel: Locator): Locator {
    return panel.getByRole('paragraph');
  }

  /**
   * A click outside the fields, repeated until it has taken effect (the page takes outside clicks a
   * moment after it loads): the calendar the gallery draws open closes with it, so the calendar a
   * field opens next is the only one the page shows.
   */
  async closeSamples(): Promise<void> {
    const heading = this.page.getByRole('heading', { level: 1, name: GALLERY_HEADING });
    await expect(async () => {
      await heading.click();
      await expect(this.locateOpenDatePanel()).toHaveCount(0, { timeout: CLOSE_WAIT_MS });
    }).toPass();
  }

  /** Opens the empty field of a select or multiselect with a click and returns the list it opened. */
  async openList(section: ChoiceSection): Promise<Locator> {
    const before = await this.countLists();
    await this.locateEmptyTrigger(section).click();
    await expect(this.locateField(section, ChoiceState.Empty)).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    return this.waitForOpenedList(before);
  }

  /**
   * Opens the empty date field with a click and returns its calendar: the calendar the gallery draws
   * open closes at that click, so the one that is left is the field's own.
   */
  async openDateField(): Promise<Locator> {
    await this.closeSamples();
    await this.locateField(ChoiceSection.DateRange, ChoiceState.Empty).click();
    const panels = this.locateDatePanels();
    await expect(panels).toHaveCount(1);
    return panels;
  }

  /**
   * Presses Tab up to `limit` times from the focused field and returns the accessible name of the
   * first day of a calendar that takes the focus, or null when no day does.
   */
  async readDayReachedByTab(limit: number): Promise<string | null> {
    for (let pressed = 0; pressed < limit; pressed++) {
      await this.page.keyboard.press('Tab');
      const name = await this.page.evaluate(
        () => document.activeElement?.getAttribute('aria-label') ?? ''
      );
      if (DAY_NAME.test(name)) return name;
    }
    return null;
  }

  /** Presses the keys one after another (a person's typing and moving on). */
  async sendKeys(keys: string[]): Promise<void> {
    for (const key of keys) await this.page.keyboard.press(key);
  }
}
