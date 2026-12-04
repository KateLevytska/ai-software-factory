import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { TextArea } from './text-area';

const LABEL = 'Коментар';

describe('TextArea', () => {
  let fixture: ComponentFixture<TextArea>;
  let element: HTMLElement;

  const findArea = () => element.querySelector('textarea') as HTMLTextAreaElement;
  const findCounter = () => element.querySelector('p.ml-auto') as HTMLElement;

  async function render(inputs: Record<string, unknown> = {}) {
    fixture.componentRef.setInput('label', LABEL);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TextArea] }).compileComponents();
    fixture = TestBed.createComponent(TextArea);
    element = fixture.nativeElement;
  });

  it('F-03 AC-1: draws the template — a textarea of four rows without resize, under its label, with a counter', async () => {
    await render();
    expect(findArea().rows).toBe(4);
    expect(findArea().className).toContain('resize-none');
    expect(element.querySelector('label > span')?.textContent).toBe(LABEL);
    const limit = PRODUCT_CONFIG.fields.longTextMaxLength;
    expect(findArea().maxLength).toBe(limit);
    expect(findCounter().textContent?.trim()).toBe(`0 / ${limit}`);
  });

  it('F-41 AC-1: the label wrapper is the white frame itself, so the word inside the empty area reads on canvas', async () => {
    await render();
    const frame = element.querySelector('label') as HTMLLabelElement;
    for (const name of ['bg-canvas', 'on-canvas', 'rounded-control'])
      expect(frame.classList.contains(name)).toBe(true);
  });

  it('F-03 AC-1: the counter follows the typed length and the field’s own limit', async () => {
    await render({ value: 'Дякуємо', maxLength: 300 });
    expect(findCounter().textContent?.trim()).toBe('7 / 300');
    expect(findArea().maxLength).toBe(300);
  });

  it('F-03 AC-2: keeps its accessible name, and shows its error once touched, linked by aria-describedby', async () => {
    const message = 'Коментар — до 500 символів';
    await render({ errors: [{ kind: 'maxLength', message }] });
    const root = element.querySelector('div.group') as HTMLElement;
    expect(findArea().getAttribute('aria-label')).toBe(LABEL);
    expect(root.getAttribute('aria-invalid')).toBeNull();

    await render({ touched: true });
    const errorLine = element.querySelector('[role="alert"]') as HTMLElement;
    expect(root.getAttribute('aria-invalid')).toBe('true');
    expect(errorLine.textContent?.trim()).toBe(message);
    expect(findArea().getAttribute('aria-describedby')).toBe(errorLine.id);
  });

  it('F-03 AC-2: reports what is typed', async () => {
    await render();
    findArea().value = 'Все чудово';
    findArea().dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe('Все чудово');
  });

  it('F-03 AC-1: a disabled field cannot be typed in', async () => {
    await render({ disabled: true });
    expect(findArea().disabled).toBe(true);
    expect(element.querySelector('div.group')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('F-34 AC-1: takes its limit from the form’s own rule, and the long text’s limit while it has none', async () => {
    await render({});
    expect(findArea().maxLength).toBe(PRODUCT_CONFIG.fields.longTextMaxLength);

    fixture.componentRef.setInput('maxLength', undefined);
    await fixture.whenStable();
    expect(findArea().maxLength).toBe(PRODUCT_CONFIG.fields.longTextMaxLength);
  });
});
