import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { ButtonVariant, BUTTON_VARIANTS, GallerySection } from '../support/design-system-texts.ts';
import { readLayoutWidths, readOwnWidth, readSizes } from '../support/layout.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';

const CONTROL_HEIGHT = PRODUCT_CONFIG.designSystem.controlHeightPx;
const ICON_BUTTON = BUTTON_VARIANTS.find(row => row.variant === ButtonVariant.Icon);

const SINGLE_LINE_FIELDS = [GallerySection.TextField, GallerySection.MaskedField];

for (const width of ALL_VIEWPORTS) {
  test(`F-03 AC-4: /design-system does not scroll sideways at ${width} px`, async ({ page }) => {
    await setViewport(page, width);
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const widths = await readLayoutWidths(page);
    expect(widths.innerWidth).toBe(width);
    expect(widths.scrollWidth).toBeLessThanOrEqual(width);
  });

  test(`F-03 AC-4: the gallery content fits its own width at ${width} px`, async ({ page }) => {
    await setViewport(page, width);
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const own = await readOwnWidth(gallery.main);
    expect(own.scrollWidth).toBeLessThanOrEqual(own.clientWidth);
  });

  test(`F-03 AC-4: every button is ${CONTROL_HEIGHT} px high at ${width} px`, async ({ page }) => {
    await setViewport(page, width);
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const heights = (await readSizes(gallery.ownButtons)).map(size => size.height);
    expect(heights.length).toBeGreaterThan(0);
    expect(heights).toEqual(heights.map(() => CONTROL_HEIGHT));
  });

  test(`F-03 AC-4: every icon button is a ${CONTROL_HEIGHT} px square at ${width} px`, async ({
    page,
  }) => {
    await setViewport(page, width);
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const sizes = await readSizes(gallery.locateButtons(ICON_BUTTON?.name ?? ''));
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes).toEqual(sizes.map(() => ({ width: CONTROL_HEIGHT, height: CONTROL_HEIGHT })));
  });

  for (const section of SINGLE_LINE_FIELDS) {
    test(`F-03 AC-4: every field of ${section} is ${CONTROL_HEIGHT} px high at ${width} px`, async ({
      page,
    }) => {
      await setViewport(page, width);
      const gallery = new DesignSystemPage(page);
      await gallery.open();
      const heights = (await readSizes(gallery.locateSection(section).getByRole('textbox'))).map(
        size => size.height
      );
      expect(heights).toHaveLength(5);
      expect(heights).toEqual(heights.map(() => CONTROL_HEIGHT));
    });
  }

  test(`F-03 AC-4: every text area is at least ${CONTROL_HEIGHT} px high at ${width} px`, async ({
    page,
  }) => {
    await setViewport(page, width);
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const sizes = await readSizes(
      gallery.locateSection(GallerySection.TextArea).getByRole('textbox')
    );
    expect(sizes).toHaveLength(5);
    for (const size of sizes) expect(size.height).toBeGreaterThanOrEqual(CONTROL_HEIGHT);
  });
}
