import { type Locator, type Page } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import {
  FILTER_AMENITIES,
  FILTER_RESET,
  FILTERS_TRIGGER,
  PRELOADER_LABEL,
  SEARCH_ACTION,
  SEARCH_FIELD_NAMES,
} from '../support/search-states-texts.ts';

/** The search panel, filter bar, states, preloader and skeleton cards of the gallery at /design-system: samples are told apart by their order. */
export class SearchStatesPage {
  readonly gallery: DesignSystemPage;
  readonly searchPanel: Locator;
  readonly searchForms: Locator;
  readonly filterBar: Locator;
  readonly emptyStates: Locator;
  readonly errorState: Locator;
  readonly preloader: Locator;
  readonly preloaderStatus: Locator;
  readonly skeletons: Locator;

  constructor(private readonly page: Page) {
    this.gallery = new DesignSystemPage(page);
    this.searchPanel = this.gallery.locateSection(GallerySection.SearchPanel);
    this.searchForms = this.searchPanel.getByRole('search');
    this.filterBar = this.gallery.locateSection(GallerySection.FilterBar);
    this.emptyStates = this.gallery.locateSection(GallerySection.EmptyState).getByRole('status');
    this.errorState = this.gallery.locateSection(GallerySection.ErrorState).getByRole('alert');
    this.preloader = this.gallery.locateSection(GallerySection.Preloader);
    this.preloaderStatus = this.preloader.getByRole('status');
    this.skeletons = this.gallery
      .locateSection(GallerySection.SkeletonCard)
      .getByRole('article', { includeHidden: true });
  }

  async open(): Promise<void> {
    await this.gallery.open();
  }

  locateSearchForm(sample: number): Locator {
    return this.searchForms.nth(sample);
  }

  locateDestination(sample: number): Locator {
    return this.locateSearchForm(sample).getByRole('combobox', {
      name: SEARCH_FIELD_NAMES.destination,
    });
  }

  locateDates(sample: number): Locator {
    return this.locateSearchForm(sample).getByRole('textbox', { name: SEARCH_FIELD_NAMES.dates });
  }

  locateStepper(sample: number, name: string): Locator {
    return this.locateSearchForm(sample).getByRole('group', { name, exact: true });
  }

  locateCategory(sample: number): Locator {
    return this.locateSearchForm(sample).getByRole('combobox', {
      name: SEARCH_FIELD_NAMES.category,
    });
  }

  locateAction(sample: number): Locator {
    return this.locateSearchForm(sample).getByRole('button', { name: SEARCH_ACTION, exact: true });
  }

  /** The controls of the default variant in the order its slots draw them: destination, dates, guests, action. */
  locateDefaultControls(sample: number): Locator[] {
    return [
      this.locateDestination(sample),
      this.locateDates(sample),
      this.locateStepper(sample, SEARCH_FIELD_NAMES.guests),
      this.locateAction(sample),
    ];
  }

  /** The controls of the `rooms` variant in the order its slots draw them: dates, guests, rooms, category, action. */
  locateRoomsControls(sample: number): Locator[] {
    return [
      this.locateDates(sample),
      this.locateStepper(sample, SEARCH_FIELD_NAMES.guests),
      this.locateStepper(sample, SEARCH_FIELD_NAMES.rooms),
      this.locateCategory(sample),
      this.locateAction(sample),
    ];
  }

  /** The filter bar's «Фільтри» trigger of one sample; it is drawn below the `lg` width only. */
  locateFilterTrigger(sample: number): Locator {
    return this.filterBar.getByRole('button', { name: FILTERS_TRIGGER, exact: true }).nth(sample);
  }

  /** The amenities filter's face the person sees: the accessible input inside the library's multiselect is visually hidden. */
  locateVisibleAmenityFace(): Locator {
    return this.filterBar.getByText(FILTER_AMENITIES, { exact: true }).filter({ visible: true });
  }

  /** The «Скинути» button of one filter bar sample. */
  locateResetButton(sample: number): Locator {
    return this.filterBar.getByRole('button', { name: FILTER_RESET, exact: true }).nth(sample);
  }

  locateAmenities(): Locator {
    return this.filterBar.getByRole('combobox');
  }

  /** The label the preloader announces; it is read by screen readers only. */
  locatePreloaderLabel(): Locator {
    return this.preloader.getByText(PRELOADER_LABEL, { exact: true });
  }

  locateSkeleton(index: number): Locator {
    return this.skeletons.nth(index);
  }
}
