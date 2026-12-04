import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { SESSION_STORAGE } from './session-storage.config';

describe('SESSION_STORAGE', () => {
  it('is the browser localStorage unless a test gives its own @DEF-SEC-03', () => {
    expect(TestBed.inject(SESSION_STORAGE)).toBe(globalThis.localStorage);
  });
});
