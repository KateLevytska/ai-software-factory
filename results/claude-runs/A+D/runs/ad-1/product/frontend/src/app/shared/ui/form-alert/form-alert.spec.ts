import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { throwError } from 'rxjs';
import { RequestState } from '@core/errors/request-state';
import { FormAlert } from './form-alert';

describe('FormAlert', () => {
  it('shows the failure text, or the fields text when the server named fields', async () => {
    await TestBed.configureTestingModule({ imports: [FormAlert] }).compileComponents();
    const fixture = TestBed.createComponent(FormAlert);
    const request = TestBed.runInInjectionContext(() => new RequestState());
    fixture.componentRef.setInput('request', request);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();

    request.run(
      throwError(() => new HttpErrorResponse({ status: 409 })),
      { texts: { fallback: 'Не вдалося' } }
    );
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Не вдалося');

    const problem = { errors: [{ field: 'email', message: 'bad' }] };
    request.run(
      throwError(() => new HttpErrorResponse({ status: 422, error: problem })),
      { texts: { fallback: 'x' } }
    );
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Перевірте поля');
  });
});
