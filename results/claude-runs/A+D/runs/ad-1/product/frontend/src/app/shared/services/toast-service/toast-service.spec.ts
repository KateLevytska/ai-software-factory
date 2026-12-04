import { describe, it, expect, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { ToastService } from './toast-service';

describe('ToastService', () => {
  it('shows a success and an error through PrimeNG messages', () => {
    TestBed.configureTestingModule({ providers: [MessageService] });
    const add = vi.spyOn(TestBed.inject(MessageService), 'add');
    const toast = TestBed.inject(ToastService);
    toast.showSuccess('Збережено');
    toast.showError('Не вдалося');
    expect(add).toHaveBeenCalledWith({ severity: 'success', summary: 'Збережено' });
    expect(add).toHaveBeenCalledWith({ severity: 'error', summary: 'Не вдалося' });
  });
});
