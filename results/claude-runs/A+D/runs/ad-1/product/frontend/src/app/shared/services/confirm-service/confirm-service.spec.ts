import { describe, it, expect, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Confirmation, ConfirmationService } from 'primeng/api';
import { ConfirmService } from './confirm-service';

const REQUEST = {
  header: 'Скасувати?',
  message: 'Дати стануть вільними.',
  accept: 'Скасувати',
  reject: 'Назад',
  danger: true,
};

describe('ConfirmService', () => {
  it('resolves true when the person confirms and false when they close it', async () => {
    TestBed.configureTestingModule({ providers: [ConfirmationService] });
    const confirmations = TestBed.inject(ConfirmationService);
    const confirm = vi.spyOn(confirmations, 'confirm');
    const service = TestBed.inject(ConfirmService);

    confirm.mockImplementationOnce((options: Confirmation) => {
      options.accept?.();
      return confirmations;
    });
    await expect(service.ask(REQUEST)).resolves.toBe(true);
    expect(confirm.mock.calls[0]?.[0]).toMatchObject({
      acceptLabel: 'Скасувати',
      rejectLabel: 'Назад',
    });

    confirm.mockImplementationOnce((options: Confirmation) => {
      options.reject?.();
      return confirmations;
    });
    await expect(service.ask({ ...REQUEST, danger: false })).resolves.toBe(false);
  });
});
