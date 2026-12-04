import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { CodeField } from './code-field';

const DIGITS = PRODUCT_CONFIG.accounts.confirmationCodeDigits;
const LABEL = 'Код із листа';

describe('CodeField', () => {
  let fixture: ComponentFixture<CodeField>;
  let element: HTMLElement;

  const findBoxes = () => [...element.querySelectorAll('input')] as HTMLInputElement[];

  async function render(inputs: Record<string, unknown> = {}) {
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CodeField] }).compileComponents();
    fixture = TestBed.createComponent(CodeField);
    element = fixture.nativeElement;
    await render({ label: LABEL });
  });

  it('F-05 AC-3: has one box for each digit of the code, each named by its place and h-control high', () => {
    const boxes = findBoxes();
    expect(boxes).toHaveLength(DIGITS);
    expect(boxes.map(box => box.getAttribute('aria-label'))).toEqual(
      boxes.map((_, index) => `Цифра ${index + 1}`)
    );
    expect(boxes.every(box => box.className.includes('h-control'))).toBe(true);
    expect(boxes.every(box => box.maxLength === 1)).toBe(true);
    expect(element.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe(LABEL);
  });

  it('F-05 AC-3: takes a code pasted into the first box and fills every box', async () => {
    const code = '123456'.slice(0, DIGITS);
    findBoxes()[0].value = code;
    findBoxes()[0].dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(code);
    expect(
      findBoxes()
        .map(box => box.value)
        .join('')
    ).toBe(code);
  });

  it('F-05 AC-3: takes a paste event of the clipboard', async () => {
    const code = '654321'.slice(0, DIGITS);
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => code } });
    findBoxes()[0].dispatchEvent(paste);
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(code);
  });

  it('F-05 AC-3: the digits typed one by one make the value', async () => {
    findBoxes()[0].value = '4';
    findBoxes()[0].dispatchEvent(new Event('input'));
    findBoxes()[1].value = '2';
    findBoxes()[1].dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe('42');
  });

  it('F-05 AC-1: shows the hint, then its error once touched, linked to every box', async () => {
    await render({ hint: 'Код надіслано на olena@mail.com' });
    expect(element.querySelector('p.min-h-5')?.textContent?.trim()).toBe(
      'Код надіслано на olena@mail.com'
    );
    await render({
      errors: [{ kind: 'code', message: 'Невірний код — введіть 6 цифр з листа' }],
      touched: true,
    });
    const alert = element.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent?.trim()).toContain('Невірний код');
    expect(element.querySelector('div.group')?.getAttribute('aria-invalid')).toBe('true');
    expect(findBoxes().every(box => box.getAttribute('aria-describedby') === alert.id)).toBe(true);
  });
});
