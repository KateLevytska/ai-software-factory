import { expect, type Locator, type Page } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import { SAMPLE_PANEL_COUNT, USER_PANEL_TEXT } from '../support/menu-texts.ts';

/** The user menu of the gallery at /design-system: its icon, the popover that opens on it, and how it closes. */
export class MenusPage {
  readonly trigger: Locator;
  /** Every menu on the page: the sample panel of the gallery and, while one is open, the user's popover. */
  readonly menus: Locator;
  private readonly gallery: DesignSystemPage;

  constructor(private readonly page: Page) {
    this.gallery = new DesignSystemPage(page);
    this.trigger = this.gallery.locateSection(GallerySection.UserMenu).getByRole('button', {
      name: USER_PANEL_TEXT.trigger,
    });
    this.menus = page.getByRole('menu');
  }

  async open(): Promise<void> {
    await this.gallery.open();
  }

  /** The heading of the user menu's section: a harmless place away from the icon and the popover under it. */
  private locateAwayPoint(): Locator {
    return this.gallery.locateSection(GallerySection.UserMenu).getByRole('heading', { level: 2 });
  }

  async openWithKeyboard(): Promise<void> {
    await this.trigger.focus();
    await this.page.keyboard.press('Enter');
  }

  async closeByLeavingWithPointer(): Promise<void> {
    await this.locateAwayPoint().hover();
  }

  async closeByClickingOutside(): Promise<void> {
    await this.locateAwayPoint().click();
  }

  async expectOpen(): Promise<void> {
    await expect(this.trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(this.menus).toHaveCount(SAMPLE_PANEL_COUNT + 1);
  }

  async expectClosed(): Promise<void> {
    await expect(this.trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(this.menus).toHaveCount(SAMPLE_PANEL_COUNT);
  }
}
