import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { ToastSeverity } from '@shared/models/toast-severity.enum';
import { ToastService } from './toast-service';

type Message = Parameters<MessageService['add']>[0];

describe('ToastService', () => {
  let toasts: ToastService;
  let shown: Message[];
  let cleared: (string | undefined)[];

  beforeEach(() => {
    shown = [];
    cleared = [];
    TestBed.configureTestingModule({
      providers: [
        {
          provide: MessageService,
          useValue: {
            add: (message: Message) => shown.push(message),
            clear: (key?: string) => cleared.push(key),
          },
        },
      ],
    });
    toasts = TestBed.inject(ToastService);
  });

  it('F-11 AC-1: a done message is sent with the success severity, its title, detail and key', () => {
    toasts.showSuccess('Дякуємо за відгук', { detail: 'Ваш відгук опубліковано.', key: 'k' });

    expect(shown).toEqual([
      {
        severity: ToastSeverity.Success,
        summary: 'Дякуємо за відгук',
        detail: 'Ваш відгук опубліковано.',
        key: 'k',
      },
    ]);
  });

  it('F-11 AC-1: an error message is sent with the error severity, and a sticky one stays until closed', () => {
    toasts.showError('Не вдалося зберегти', { sticky: true });

    expect(shown).toEqual([
      { severity: ToastSeverity.Error, summary: 'Не вдалося зберегти', sticky: true },
    ]);
  });

  it('F-11 AC-1: clears the messages of the toast it is told', () => {
    toasts.clear('k');
    toasts.clear();

    expect(cleared).toEqual(['k', undefined]);
  });
});
