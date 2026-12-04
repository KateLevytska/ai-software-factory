import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RejectionReason } from './rejection-reason';

describe('RejectionReason', () => {
  let fixture: ComponentFixture<RejectionReason>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RejectionReason] }).compileComponents();
    fixture = TestBed.createComponent(RejectionReason);
  });

  it('F-25 AC-3: says the hotel rejected the booking and why, in the hotel’s words @BKG-LC-001', async () => {
    fixture.componentRef.setInput('reason', 'номер закрито на ремонт');
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent.replace(/\s+/g, ' ');
    expect(text).toContain('Готель відхилив бронювання');
    expect(text).toContain('Причина: номер закрито на ремонт');
  });

  it('F-25 AC-3: draws nothing for a booking with no reason', async () => {
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent.trim()).toBe('');
  });
});
