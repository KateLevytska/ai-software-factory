import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { BrandPhotoUse, FontCategory, PhotoSide, type BrandFontChoice } from '@contracts';
import { BrandFontsPicker } from '@shared/ui/brand-fonts/brand-fonts';
import { ColourRole, HarmonyScheme, ThemeMode } from '@contracts/colour';
import type { ApprovalBrand } from '@contracts';
import { BrandReview, type BrandReviewChange } from './brand-review';

const brand: ApprovalBrand = {
  name: 'Hotel Booking',
  palette: { primary: '#a61b2b', accent: '#f5b66b' },
  fonts: { heading: 'Montserrat', body: 'Inter' },
  logo: 'frontend/public/brand/logo.svg',
  favicon: 'frontend/public/brand/favicon.svg',
  photos: [
    {
      use: BrandPhotoUse.AuthBackground,
      file: 'frontend/public/brand/auth-background.webp',
      focus: PhotoSide.Right,
      contentSide: PhotoSide.Left,
    },
  ],
};

describe('BrandReview', () => {
  let fixture: ComponentFixture<BrandReview>;
  const changes: BrandReviewChange[] = [];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BrandReview] }).compileComponents();
    fixture = TestBed.createComponent(BrandReview);
    fixture.componentRef.setInput('brand', brand);
    fixture.componentRef.setInput('fileUrl', (path: string) => `/api/workspace/file?path=${path}`);
    fixture.componentInstance.changed.subscribe(change => changes.push(change));
    await fixture.whenStable();
  });

  const getElement = (): HTMLElement => fixture.nativeElement as HTMLElement;

  it('shows a picker per colour and reports only the changed colours', async () => {
    const picker = getElement().querySelector('[data-colour="accent"] input') as HTMLInputElement;
    expect(picker.value).toBe('#f5b66b');
    picker.value = '#c2410c';
    picker.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(changes.at(-1)).toEqual({
      name: null,
      scheme: null,
      fonts: null,
      palette: { accent: '#c2410c' },
      uploads: {},
      colourConflicts: 0,
      keepsConflicts: false,
      approvedItems: [],
      allApproved: false,
      compressing: false,
    });
    expect(getElement().querySelector('[data-colour="accent"]')?.textContent).toContain('changed');
  });

  it('explains a colour that breaks a pair, offers one that fits and asks to change or keep it', async () => {
    fixture.componentRef.setInput('brand', {
      ...brand,
      surfaces: [
        {
          name: 'page',
          theme: ThemeMode.Light,
          background: '#ffffff',
          colours: { [ColourRole.Text]: '#292929', [ColourRole.Link]: 'primary' },
        },
      ],
      harmony: { scheme: HarmonyScheme.Complementary },
    });
    await fixture.whenStable();
    const picker = getElement().querySelector('[data-colour="primary"] input') as HTMLInputElement;
    picker.value = '#f2a7b0';
    picker.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    const advice = getElement().querySelector('[data-advice="primary"]');
    expect(advice?.textContent).toContain('A link on “page” reads at');
    expect(changes.at(-1)).toMatchObject({ colourConflicts: 1, keepsConflicts: false });
    const keep = getElement().querySelector('[data-keep-colours] input') as HTMLInputElement;
    keep.click();
    await fixture.whenStable();
    expect(changes.at(-1)).toMatchObject({ colourConflicts: 1, keepsConflicts: true });
    (advice?.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(getElement().querySelector('[data-advice="primary"]')).toBeNull();
    expect(changes.at(-1)).toMatchObject({ colourConflicts: 0, keepsConflicts: false });
  });

  it('a blue accent beside a red primary: the card offers the scheme it fits and sends that scheme (run-9)', async () => {
    fixture.componentRef.setInput('brand', {
      ...brand,
      palette: { primary: '#c8102e', accent: '#a30b0b', danger: '#b91c1c' },
      harmony: { scheme: HarmonyScheme.Monochromatic },
    });
    await fixture.whenStable();
    const picker = getElement().querySelector('[data-colour="accent"] input') as HTMLInputElement;
    picker.value = '#10c8aa';
    picker.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    const advice = getElement().querySelector('[data-advice="accent"]');
    const switches = Array.from(advice?.querySelectorAll('button') ?? []).filter(button =>
      button.textContent?.includes('Switch to complementary')
    );
    expect(switches).toHaveLength(1);
    switches[0]?.click();
    await fixture.whenStable();
    expect(changes.at(-1)).toMatchObject({
      scheme: HarmonyScheme.Complementary,
      colourConflicts: 0,
    });
    const select = getElement().querySelector('[data-scheme] select') as HTMLSelectElement;
    expect(select.value).toBe(HarmonyScheme.Complementary);
  });

  it('an accent of the colour of errors is explained as reading like a warning (run-9)', async () => {
    fixture.componentRef.setInput('brand', {
      ...brand,
      palette: { primary: '#c8102e', accent: '#1060c8', danger: '#b91c1c' },
    });
    await fixture.whenStable();
    const picker = getElement().querySelector('[data-colour="accent"] input') as HTMLInputElement;
    picker.value = '#a30b0b';
    picker.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(getElement().querySelector('[data-advice="accent"]')?.textContent).toContain(
      'reads as a warning'
    );
  });

  it('renames the product: the field starts with the designer’s name and reports only a new one (run-9)', async () => {
    const field = getElement().querySelector('[data-product-name] input') as HTMLInputElement;
    expect(field.value).toBe('Hotel Booking');
    field.value = ' Booking Stars ';
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(changes.at(-1)?.name).toBe('Booking Stars');
    field.value = 'Hotel Booking';
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(changes.at(-1)?.name).toBeNull();
  });

  it('shows the designer’s logo, favicon and photos from the repository', () => {
    const images = [...getElement().querySelectorAll('[data-file] fc-image-preview')].map(i =>
      i.getAttribute('data-src')
    );
    expect(images).toEqual([
      '/api/workspace/file?path=frontend/public/brand/logo.svg',
      '/api/workspace/file?path=frontend/public/brand/favicon.svg',
      '/api/workspace/file?path=frontend/public/brand/auth-background.webp',
      '',
      '',
      '',
    ]);
  });

  it('takes the owner’s photos of the cards in their order', async () => {
    // The test DOM has no object URLs: name each preview after its file.
    Object.assign(URL, {
      createObjectURL: (file: File) => `blob:${file.name}`,
      revokeObjectURL: () => undefined,
    });
    const picker = getElement().querySelector('#brand-card-photos') as HTMLInputElement;
    const photos = [
      new File(['a'], 'lviv.jpg', { type: 'image/jpeg' }),
      new File(['b'], 'sea.webp', { type: 'image/webp' }),
    ];
    Object.defineProperty(picker, 'files', { value: photos, configurable: true });
    picker.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(changes.at(-1)?.uploads.cardPhotos).toEqual(photos);
    expect(getElement().querySelectorAll('[data-cards] fc-image-preview')).toHaveLength(2);
  });

  it('the brand is approved item by item: a changed item needs a new tick (run-8 BUG-38)', async () => {
    fixture.componentRef.setInput('ticksKey', 'D-01');
    fixture.componentRef.setInput('brand', {
      ...brand,
      icons: [
        { use: 'search', primeIcon: 'search' },
        { use: 'amenity wifi', file: 'frontend/public/brand/icons/wifi.svg' },
      ],
    });
    await fixture.whenStable();
    const ticks = [...getElement().querySelectorAll<HTMLInputElement>('[data-tick] input')];
    expect(ticks.map(tick => tick.closest('[data-tick]')?.getAttribute('data-tick'))).toEqual([
      'logo@frontend/public/brand/logo.svg',
      'colour:primary@#a61b2b',
      'colour:accent@#f5b66b',
      'favicon@frontend/public/brand/favicon.svg',
      'icon:search@search',
      'icon:amenity wifi@frontend/public/brand/icons/wifi.svg',
      'auth-background@frontend/public/brand/auth-background.webp',
    ]);
    for (const tick of ticks) {
      tick.checked = true;
      tick.dispatchEvent(new Event('change'));
    }
    await fixture.whenStable();
    expect(changes.at(-1)?.allApproved).toBe(true);
    expect(localStorage.getItem('fc-brand-ticks:D-01')).toContain('icon:search@search');

    const picker = getElement().querySelector('[data-colour="accent"] input') as HTMLInputElement;
    picker.value = '#c2410c';
    picker.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(changes.at(-1)?.allApproved).toBe(false);
    expect(changes.at(-1)?.approvedItems).not.toContain('colour:accent@#c2410c');
  });

  it('shows every icon as the product will: a PrimeIcon, or an own SVG in the text colour', async () => {
    fixture.componentRef.setInput('brand', {
      ...brand,
      icons: [
        { use: 'search', primeIcon: 'search' },
        { use: 'amenity wifi', file: 'frontend/public/brand/icons/wifi.svg' },
      ],
    });
    await fixture.whenStable();
    const icons = getElement().querySelectorAll('[data-icons] fc-brand-icon');
    expect(icons).toHaveLength(2);
    expect(icons[0]?.querySelector('svg')).not.toBeNull();
    expect(icons[1]?.classList.contains('mask-icon')).toBe(true);
    expect(icons[1]?.getAttribute('style')).toContain('wifi.svg');
  });

  it('offers the colours of her own SVG logo as the main colour and accent (run-8 BUG-38)', async () => {
    Object.assign(URL, {
      createObjectURL: (file: File) => `blob:${file.name}`,
      revokeObjectURL: () => undefined,
    });
    const picker = getElement().querySelector('#brand-file-logo') as HTMLInputElement;
    const logo = new File(
      [
        '<svg><path fill="#0a7c66"/><path fill="#0a7c66"/><path fill="#f2b705"/><rect fill="#fff"/></svg>',
      ],
      'hata.svg',
      { type: 'image/svg+xml' }
    );
    Object.defineProperty(picker, 'files', { value: [logo], configurable: true });
    picker.dispatchEvent(new Event('change'));
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
    const offered = getElement().querySelector('[data-logo-colours]');
    expect(offered?.textContent).toContain('#0a7c66');
    expect(offered?.textContent).toContain('#f2b705');
    (offered?.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(changes.at(-1)?.palette).toEqual({ primary: '#0a7c66', accent: '#f2b705' });
    expect(changes.at(-1)?.uploads.logo).toBe(logo);
  });

  it('names the designer’s fonts, and with the Factory’s list lets her choose them (DEF-DS-08)', async () => {
    expect(getElement().textContent).toContain('Montserrat');
    expect(getElement().querySelector('[data-brand-fonts]')).toBeNull();
    const choice: BrandFontChoice = {
      options: [
        { family: 'Inter', category: FontCategory.SansSerif, stack: "'Inter', sans-serif" },
        { family: 'Lora', category: FontCategory.Serif, stack: "'Lora', serif" },
      ],
      stylesheet: 'https://fonts.googleapis.com/css2?family=Inter&family=Lora&display=swap',
    };
    fixture.componentRef.setInput('fontChoice', choice);
    await fixture.whenStable();
    expect(getElement().querySelector('[data-brand-fonts]')).not.toBeNull();
    const picker = fixture.debugElement.query(By.directive(BrandFontsPicker));
    (picker.componentInstance as BrandFontsPicker).changed.emit({ heading: 'Lora', body: 'Inter' });
    await fixture.whenStable();
    expect(changes.at(-1)?.fonts).toEqual({ heading: 'Lora', body: 'Inter' });
    const mockup = getElement().querySelector('fc-brand-mockup') as HTMLElement;
    expect(mockup.style.getPropertyValue('--mock-heading')).toContain('Lora');
    (picker.componentInstance as BrandFontsPicker).changed.emit(brand.fonts);
    await fixture.whenStable();
    expect(changes.at(-1)?.fonts, 'the designer’s own fonts are no change').toBeNull();
  });
});
