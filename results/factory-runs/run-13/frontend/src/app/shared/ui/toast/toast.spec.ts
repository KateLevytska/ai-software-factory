import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { ToastSeverity } from '@shared/models/toast-severity.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { TOAST_PARTS, TOAST_TEXT, TOAST_TONES } from './toast.constants';
import { Toast } from './toast';

@Component({
  imports: [Toast],
  template: `<ht-toast [key]="key" />`,
})
class Host {
  readonly key = 'sample';
}

describe('Toast', () => {
  let fixture: ComponentFixture<Host>;
  let toasts: ToastService;

  const readMessages = (): HTMLElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
      '[role="status"], [role="alert"]'
    ),
  ];

  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ providers: [MessageService] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    toasts = TestBed.inject(ToastService);
    await waitUntilSettled();
  });

  afterEach(() => fixture.destroy());

  it('F-11 AC-1: a done message is a status with the success border, the check icon, its title and detail, and a close button', async () => {
    toasts.showSuccess('Дякуємо за відгук', {
      detail: 'Ваш відгук опубліковано.',
      key: 'sample',
      sticky: true,
    });
    await waitUntilSettled();
    const [message] = readMessages();
    const tone = TOAST_TONES[ToastSeverity.Success];

    expect(message.getAttribute('role')).toBe('status');
    for (const name of tone.message.split(' ')) expect(message.classList.contains(name)).toBe(true);
    expect(message.querySelector('use')?.getAttribute('href')).toBe(
      '/brand/icons/check-circle.svg#icon'
    );
    expect(
      message.querySelector(`p.${TOAST_PARTS.summary.split(' ')[0]}`)?.textContent?.trim()
    ).toBe('Дякуємо за відгук');
    expect(message.textContent).toContain('Ваш відгук опубліковано.');
    expect(message.querySelectorAll(`button[aria-label="${TOAST_TEXT.close}"]`)).toHaveLength(1);
  });

  it('F-11 AC-1: an error message is an alert with the danger border and the warning icon in the danger colour', async () => {
    toasts.showError('Не вдалося зберегти', { key: 'sample', sticky: true });
    await waitUntilSettled();
    const [message] = readMessages();

    expect(message.getAttribute('role')).toBe('alert');
    expect(message.classList.contains('border-danger')).toBe(true);
    expect(message.classList.contains('border-success')).toBe(false);
    const icon = message.querySelector('ht-icon') as HTMLElement;
    expect(icon.querySelector('use')?.getAttribute('href')).toBe(
      '/brand/icons/exclamation-triangle.svg#icon'
    );
    expect(icon.classList.contains('text-danger')).toBe(true);
    // A message with no detail draws no empty line.
    expect(message.querySelectorAll('p')).toHaveLength(1);
  });

  it('F-11 AC-1: the close button takes the message away', async () => {
    toasts.showSuccess('Готово', { key: 'sample', sticky: true });
    await waitUntilSettled();

    (readMessages()[0].querySelector('button') as HTMLButtonElement).click();
    await waitUntilSettled();

    expect(readMessages().filter(message => message.textContent?.includes('Готово'))).toHaveLength(
      0
    );
  });

  it('F-11 AC-1: shows only the messages of its own key', async () => {
    toasts.showSuccess('Чужий', { key: 'other', sticky: true });
    toasts.showSuccess('Свій', { key: 'sample', sticky: true });
    await waitUntilSettled();

    expect(readMessages().map(message => message.textContent?.trim())).toEqual([
      expect.stringContaining('Свій'),
    ]);
  });
});
