import { describe, expect, it } from 'vitest';
import { ToastSeverity } from '@shared/models/toast-severity.enum';
import { TOAST_TONES } from '@shared/ui/toast/toast.constants';
import { pickToastTone } from './pick-toast-tone.util';

describe('pickToastTone', () => {
  it('F-11 AC-1: an error message gets the error look, the danger border and the alert role', () => {
    const tone = pickToastTone(ToastSeverity.Error);

    expect(tone).toBe(TOAST_TONES[ToastSeverity.Error]);
    expect(tone.message).toContain('border-danger');
    expect(tone.role).toBe('alert');
  });

  it('F-11 AC-1: a done message and a message of no known severity get the done look', () => {
    expect(pickToastTone(ToastSeverity.Success).message).toContain('border-success');
    expect(pickToastTone(undefined)).toBe(TOAST_TONES[ToastSeverity.Success]);
    expect(pickToastTone('info')).toBe(TOAST_TONES[ToastSeverity.Success]);
  });
});
