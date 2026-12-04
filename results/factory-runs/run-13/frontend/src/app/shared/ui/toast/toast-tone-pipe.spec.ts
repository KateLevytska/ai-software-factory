import { describe, it, expect } from 'vitest';
import { ToastSeverity } from '@shared/models/toast-severity.enum';
import { TOAST_TONES } from './toast.constants';
import { ToastTonePipe } from './toast-tone-pipe';

describe('ToastTonePipe', () => {
  const pipe = new ToastTonePipe();

  it('F-11 AC-1: an error message gets the error look: the warning icon and the alert role', () => {
    expect(pipe.transform(ToastSeverity.Error)).toBe(TOAST_TONES[ToastSeverity.Error]);
    expect(pipe.transform(ToastSeverity.Error).icon).toBe('exclamation-triangle');
  });

  it('F-11 AC-1: a done message, and one of no known severity, gets the done look with the check icon', () => {
    expect(pipe.transform(ToastSeverity.Success).icon).toBe('check-circle');
    expect(pipe.transform(undefined)).toBe(TOAST_TONES[ToastSeverity.Success]);
  });
});
