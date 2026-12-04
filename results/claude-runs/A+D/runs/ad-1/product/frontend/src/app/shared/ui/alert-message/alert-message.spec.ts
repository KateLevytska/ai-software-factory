import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { AlertMessage } from './alert-message';

describe('AlertMessage', () => {
  it('announces a message and shows nothing without one', async () => {
    await TestBed.configureTestingModule({ imports: [AlertMessage] }).compileComponents();
    const fixture = TestBed.createComponent(AlertMessage);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.componentRef.setInput('text', 'Не вдалося');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toBe('Не вдалося');
  });
});
