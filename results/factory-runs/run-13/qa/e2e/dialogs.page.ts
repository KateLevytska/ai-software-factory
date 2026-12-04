import { type Locator, type Page } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import { ToastRole } from '../support/dialog-texts.ts';

/** The dialogs, confirmations and toasts of the gallery at /design-system: the samples are told apart by their order in the section. */
export class DialogsPage {
  private readonly gallery: DesignSystemPage;

  constructor(page: Page) {
    this.gallery = new DesignSystemPage(page);
  }

  async open(): Promise<void> {
    await this.gallery.open();
  }

  locateSection(section: GallerySection): Locator {
    return this.gallery.locateSection(section);
  }

  locateVariantHeading(section: GallerySection, variant: string): Locator {
    return this.gallery.locateStateHeading(section, variant);
  }

  locateDialog(section: GallerySection, index: number): Locator {
    return this.locateSection(section).getByRole('dialog').nth(index);
  }

  locateToast(role: ToastRole): Locator {
    return this.locateSection(GallerySection.Toast).getByRole(role);
  }
}
