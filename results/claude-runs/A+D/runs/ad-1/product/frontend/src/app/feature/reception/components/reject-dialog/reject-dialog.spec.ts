import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { REJECT_TEXT } from '../../models/reception.constants';
import { RejectDialog } from './reject-dialog';

describe('RejectDialog', () => {
  let fixture: ComponentFixture<RejectDialog>;
  let rejected: string[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RejectDialog] }).compileComponents();
    fixture = TestBed.createComponent(RejectDialog);
    rejected = [];
    fixture.componentInstance.rejected.subscribe(reason => rejected.push(reason));
    fixture.componentRef.setInput('visible', true);
    await fixture.whenStable();
  });

  const findReason = () => document.querySelector<HTMLTextAreaElement>('#reject-reason');
  const findSubmit = () =>
    document.querySelector<HTMLButtonElement>(
      'p-dialog button[type="submit"], .p-dialog button[type="submit"]'
    );

  async function type(reason: string): Promise<void> {
    const field = findReason();
    if (!field) throw new Error('no reason field');
    field.value = reason;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  it('F-08 AC-3: will not reject without a reason or with a too long one @BKG-DESK-001', async () => {
    await type('   ');
    expect(document.body.textContent).toContain(REJECT_TEXT.required);
    expect(findSubmit()?.disabled).toBe(true);
    await type('x'.repeat(PRODUCT_CONFIG.fields.longTextMaxLength + 1));
    expect(findSubmit()?.disabled).toBe(true);
  });

  it('F-08 AC-3: rejects with the reason typed, trimmed @BKG-DESK-001', async () => {
    await type('  Ремонт у номері ');
    findSubmit()?.click();
    await fixture.whenStable();
    expect(rejected).toEqual(['Ремонт у номері']);
  });
});
