import { describe, it, expect } from 'vitest';
import type { AppError } from '@core/errors/app-error.model';
import { findSaveFailure } from './find-save-failure.util';

const ERROR = { status: 422 } as AppError;
const buildRequest = (message: string | null, error: AppError | null) => ({
  message: () => message,
  error: () => error,
});

describe('findSaveFailure', () => {
  it('F-35 AC-3: says the page’s words when it has them, and nothing while nothing failed', () => {
    expect(findSaveFailure(buildRequest('Не вдалося', ERROR), 0, 'запасне')).toBe('Не вдалося');
    expect(findSaveFailure(buildRequest(null, null), 0, 'запасне')).toBeNull();
  });

  it('F-35 AC-3: a refusal that names no field of the form gets the fallback; one a field explains gets none', () => {
    expect(findSaveFailure(buildRequest(null, ERROR), 0, 'запасне')).toBe('запасне');
    expect(findSaveFailure(buildRequest(null, ERROR), 2, 'запасне')).toBeNull();
  });
});
