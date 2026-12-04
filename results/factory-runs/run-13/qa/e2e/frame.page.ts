import type { Locator, Page } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import {
  BACKDROP_CONTENT,
  BREADCRUMBS_LABEL,
  PAGE_CONTENT_SAMPLE,
  PAGE_HEADER_SAMPLE,
  PHOTO_ALT,
} from '../support/frame-texts.ts';
import { SHELL_TEXT } from '../support/shell-texts.ts';

/** The page-frame sections of the gallery at /design-system: the footer, the page, the photo backdrop, the breadcrumbs and the photo. */
export class FramePage {
  readonly gallery: DesignSystemPage;
  /** The footer sample's logo link and its copyright line. */
  readonly footerLogoLink: Locator;
  readonly footerText: Locator;
  /** Every `main` the page samples draw (the default sample's, then the bare one's) and the words of the default's header slot. */
  readonly pageMains: Locator;
  readonly pageHeaderSample: Locator;
  /** The logo links of the page samples: only a sample that shows a footer has one. */
  readonly pageFooterLinks: Locator;
  /** The photos the backdrop samples lay under their content (decorative: no name), and the content over them. */
  readonly backdropPhotos: Locator;
  readonly backdropContents: Locator;
  /** The breadcrumb navigations, one per sample. */
  readonly crumbNavigations: Locator;
  /** The photo samples: the figure and the image of each. */
  readonly photoFigures: Locator;
  readonly photoImages: Locator;

  constructor(readonly page: Page) {
    this.gallery = new DesignSystemPage(page);
    const footer = this.gallery.locateSection(GallerySection.Footer);
    this.footerLogoLink = footer.getByRole('link', { name: SHELL_TEXT.productName });
    this.footerText = footer.getByText(SHELL_TEXT.rightsReserved);
    const framePage = this.gallery.locateSection(GallerySection.Page);
    this.pageMains = framePage.getByRole('main');
    this.pageHeaderSample = framePage.getByText(PAGE_HEADER_SAMPLE);
    this.pageFooterLinks = framePage.getByRole('link', { name: SHELL_TEXT.productName });
    const backdrop = this.gallery.locateSection(GallerySection.PhotoBackdrop);
    this.backdropPhotos = backdrop.getByRole('presentation');
    this.backdropContents = backdrop.getByText(BACKDROP_CONTENT);
    this.crumbNavigations = this.gallery
      .locateSection(GallerySection.Breadcrumbs)
      .getByRole('navigation', { name: BREADCRUMBS_LABEL });
    const photo = this.gallery.locateSection(GallerySection.Photo);
    this.photoFigures = photo.getByRole('figure');
    this.photoImages = photo.getByRole('img', { name: PHOTO_ALT });
  }

  async open(): Promise<void> {
    await this.gallery.open();
  }

  /** Brings the photo samples near the window: a lazy photo is fetched, and fails, only then. */
  async scrollToPhotos(): Promise<void> {
    await this.gallery.locateSection(GallerySection.Photo).scrollIntoViewIfNeeded();
  }

  /** The heading that names a state of a section; samples lie in the gallery's order beneath their headings. */
  locateStateHeading(section: GallerySection, state: string): Locator {
    return this.gallery.locateStateHeading(section, state);
  }

  /** The content line of the page samples («Сторінка»). */
  locatePageContents(): Locator {
    return this.gallery.locateSection(GallerySection.Page).getByRole('heading', {
      level: 3,
      name: PAGE_CONTENT_SAMPLE,
      exact: true,
    });
  }

  /** The steps (list items) of one breadcrumb navigation: the separators are hidden from assistive technology and not found. */
  locateCrumbs(index: number): Locator {
    return this.crumbNavigations.nth(index).getByRole('listitem');
  }

  /** The steps and the separators between them, hidden ones included. */
  locateStepsAndSeparators(index: number): Locator {
    return this.crumbNavigations.nth(index).getByRole('listitem', { includeHidden: true });
  }

  locateCrumbLink(index: number, name: string): Locator {
    return this.crumbNavigations.nth(index).getByRole('link', { name });
  }
}
