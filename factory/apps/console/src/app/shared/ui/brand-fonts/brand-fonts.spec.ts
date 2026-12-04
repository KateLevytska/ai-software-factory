import { describe, it, expect, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Select } from 'primeng/select';
import { FontCategory, type BrandFontChoice, type BrandFonts } from '@contracts';
import { BrandFontsPicker } from './brand-fonts';

const CHOICE: BrandFontChoice = {
  options: [
    {
      family: 'Inter',
      category: FontCategory.SansSerif,
      stack: "'Inter', ui-sans-serif, sans-serif",
    },
    { family: 'Lora', category: FontCategory.Serif, stack: "'Lora', ui-serif, Georgia, serif" },
  ],
  stylesheet:
    'https://fonts.googleapis.com/css2?family=Inter:wght@400&family=Lora:wght@400&display=swap',
};
const FONTS: BrandFonts = { heading: 'Lora', body: 'Inter' };

describe('BrandFontsPicker', () => {
  const create = async (fonts: BrandFonts = FONTS) => {
    const fixture = TestBed.createComponent(BrandFontsPicker);
    fixture.componentRef.setInput('fonts', fonts);
    fixture.componentRef.setInput('choice', CHOICE);
    const changes: BrandFonts[] = [];
    fixture.componentInstance.changed.subscribe(change => changes.push(change));
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement, changes };
  };
  const findStylesheets = () =>
    Array.from(document.head.querySelectorAll('link')).filter(
      link => link.getAttribute('href') === CHOICE.stylesheet
    );

  afterEach(() => findStylesheets().forEach(link => link.remove()));

  it('shows a select per role and a sample drawn in the chosen fonts', async () => {
    const { element } = await create();
    expect(element.querySelector('[data-font="heading"]')?.textContent).toContain('Heading font');
    expect(element.querySelector('[data-font="body"]')?.textContent).toContain('Body font');
    const heading = element.querySelector<HTMLElement>('[data-sample-heading]');
    const text = element.querySelector<HTMLElement>('[data-sample-text]');
    expect(heading?.style.fontFamily).toContain('Lora');
    expect(text?.style.fontFamily).toContain('Inter');
    expect(text?.textContent).toContain('ґольфів');
  });

  it('loads the fonts of the list once, from the stylesheet the orchestrator gives', async () => {
    await create();
    await create();
    expect(findStylesheets().length).toBe(1);
  });

  it('reports her font for one role and keeps the other', async () => {
    const { fixture, changes } = await create();
    const [headingSelect] = fixture.debugElement.queryAll(By.directive(Select));
    (headingSelect?.componentInstance as Select).onChange.emit({ value: 'Inter' });
    expect(changes).toEqual([{ heading: 'Inter', body: 'Inter' }]);
  });
});
