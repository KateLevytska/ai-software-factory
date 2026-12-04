import { expect, type Locator, type Page } from '@playwright/test';
import {
  GALLERY_HEADING,
  GallerySection,
  HIDE_TOGGLE_NAME,
  MASKED_LABEL,
  SHOW_TOGGLE_NAME,
} from '../support/design-system-texts.ts';
import {
  CHECKBOX_LABEL,
  CODE_GROUP_LABEL,
  NUMBER_LABEL,
  RATING_GROUP_LABEL,
  REQUIREMENTS_LABEL,
  STEPPER_LABEL,
  STEPPER_MINUS,
  STEPPER_PLUS,
  STRENGTH_LABEL,
} from '../support/other-fields-texts.ts';
import { GalleryRoute } from '../support/routes.ts';

/** The gallery of the shared components at /design-system: one region per component. */
export class DesignSystemPage {
  readonly heading: Locator;
  readonly main: Locator;
  readonly allHeadings: Locator;
  /** The buttons of F-03's own sections: ht-button and the password field's show/hide button (other tasks add their own sections to the gallery). */
  readonly ownButtons: Locator;
  /** The masked fields of the gallery; the first is the empty one the tests type into. */
  readonly maskedFields: Locator;
  readonly showToggles: Locator;
  readonly hideToggles: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1, name: GALLERY_HEADING });
    // F-06's ht-page samples draw a `main` of their own inside the gallery: the page's is the first.
    this.main = page.getByRole('main').first();
    this.allHeadings = this.main.getByRole('heading');
    this.ownButtons = this.locateSection(GallerySection.Button)
      .getByRole('button')
      .or(this.locateSection(GallerySection.MaskedField).getByRole('button'));
    const masked = this.locateSection(GallerySection.MaskedField);
    this.maskedFields = masked.getByRole('textbox', { name: MASKED_LABEL });
    this.showToggles = masked.getByRole('button', { name: SHOW_TOGGLE_NAME });
    this.hideToggles = masked.getByRole('button', { name: HIDE_TOGGLE_NAME });
  }

  async open(): Promise<void> {
    await this.page.goto(GalleryRoute.DesignSystem);
    await expect(this.heading).toBeVisible();
  }

  locateSection(section: GallerySection): Locator {
    return this.page.getByRole('region', { name: section, exact: true });
  }

  locateButtons(name: string): Locator {
    return this.locateSection(GallerySection.Button).getByRole('button', { name });
  }

  locateDisabledButtons(name: string): Locator {
    return this.locateSection(GallerySection.Button).getByRole('button', {
      name,
      disabled: true,
    });
  }

  locateDisabledFields(section: GallerySection): Locator {
    return this.locateSection(section).getByRole('textbox', { disabled: true });
  }

  locateFields(section: GallerySection, label: string): Locator {
    return this.locateSection(section).getByRole('textbox', { name: label });
  }

  /** The fields whose accessible description (aria-describedby) is the error text. */
  locateFieldsDescribedBy(section: GallerySection, description: string): Locator {
    return this.locateSection(section).getByRole('textbox', { description });
  }

  /** The error lines the section shows now (an error line is `role="alert"`; a hidden one is not found). */
  locateAlerts(section: GallerySection): Locator {
    return this.locateSection(section).getByRole('alert');
  }

  /** Types a value into the empty masked field and waits for the field to hold it. */
  async typeIntoMaskedField(value: string): Promise<void> {
    await this.maskedFields.first().fill(value);
    await expect(this.maskedFields.first()).toHaveValue(value);
  }

  /** The levels of the headings of the page, in the order they stand. */
  async readHeadingLevels(): Promise<number[]> {
    return this.allHeadings.evaluateAll(headings =>
      headings.map(heading => Number(heading.tagName.slice(1)))
    );
  }

  /** The heading of one state of a section (an h3). */
  locateStateHeading(section: GallerySection, state: string): Locator {
    return this.locateSection(section).getByRole('heading', {
      level: 3,
      name: state,
      exact: true,
    });
  }

  locateCheckbox(index: number): Locator {
    return this.locateSection(GallerySection.Checkbox)
      .getByRole('checkbox', { name: CHECKBOX_LABEL })
      .nth(index);
  }

  locateCheckboxLabel(index: number): Locator {
    return this.locateSection(GallerySection.Checkbox).getByText(CHECKBOX_LABEL).nth(index);
  }

  locateStepper(index: number): Locator {
    return this.locateSection(GallerySection.Stepper)
      .getByRole('group', { name: STEPPER_LABEL })
      .nth(index);
  }

  locateStepperMinus(index: number): Locator {
    return this.locateStepper(index).getByRole('button', { name: STEPPER_MINUS });
  }

  locateStepperPlus(index: number): Locator {
    return this.locateStepper(index).getByRole('button', { name: STEPPER_PLUS });
  }

  /** The value text between the stepper's buttons (a status). */
  locateStepperValue(index: number): Locator {
    return this.locateStepper(index).getByRole('status');
  }

  /** Presses a stepper button `times` times, waiting for each press to be enabled. */
  async waitToClickStepper(button: Locator, times: number): Promise<void> {
    for (let press = 0; press < times; press++) {
      await expect(button).toBeEnabled();
      await button.click();
    }
  }

  locateNumber(index: number): Locator {
    return this.locateSection(GallerySection.NumberField)
      .getByRole('spinbutton', { name: NUMBER_LABEL })
      .nth(index);
  }

  /** Types a text into a number field and leaves it, the way a person does. */
  async typeNumber(field: Locator, text: string): Promise<void> {
    await field.fill(text);
    await field.blur();
  }

  locateCode(index: number): Locator {
    return this.locateSection(GallerySection.CodeField)
      .getByRole('group', { name: CODE_GROUP_LABEL })
      .nth(index);
  }

  locateCodeCells(index: number): Locator {
    return this.locateCode(index).getByRole('textbox');
  }

  /** The digits the cells of a code field hold now, in order. */
  async readCodeCells(index: number): Promise<string[]> {
    return this.locateCodeCells(index).evaluateAll(cells =>
      cells.map(cell => (cell as HTMLInputElement).value)
    );
  }

  /** The value of one attribute on each cell of a code field, in order. */
  async readCodeAttributes(index: number, attribute: string): Promise<(string | null)[]> {
    return this.locateCodeCells(index).evaluateAll(
      (cells, name) => cells.map(cell => cell.getAttribute(name)),
      attribute
    );
  }

  locateRating(index: number): Locator {
    return this.locateSection(GallerySection.Rating)
      .getByRole('radiogroup', { name: RATING_GROUP_LABEL })
      .nth(index);
  }

  locateRequirements(index: number): Locator {
    return this.locateSection(GallerySection.Requirements)
      .getByRole('list', { name: REQUIREMENTS_LABEL })
      .nth(index);
  }

  /** The word that names a strength under its meter. */
  locateStrengthWord(word: string): Locator {
    return this.locateSection(GallerySection.Strength).getByText(word, { exact: true });
  }

  locateStrength(index: number): Locator {
    return this.locateSection(GallerySection.Strength)
      .getByRole('meter', { name: STRENGTH_LABEL })
      .nth(index);
  }
}
