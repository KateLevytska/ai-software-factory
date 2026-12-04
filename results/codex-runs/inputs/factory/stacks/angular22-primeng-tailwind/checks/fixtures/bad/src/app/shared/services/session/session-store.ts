import { signal } from '@angular/core';
import { notifySessionChanged } from './session-events';

export const readSession = (): string => {
  notifySessionChanged();
  return '';
};

export class SessionState {
  user = '';
  readonly ready = signal(false);
}

// FE-STRUCT-11: a setting outside a *.config.ts (run-3, case 59).
export const SESSION_TIMEOUT_MS = 900_000;
