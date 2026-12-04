import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApprovalFacts } from './approval-facts';

describe('ApprovalFacts', () => {
  let fixture: ComponentFixture<ApprovalFacts>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ApprovalFacts] }).compileComponents();
    fixture = TestBed.createComponent(ApprovalFacts);
    fixture.componentRef.setInput('facts', [
      { label: 'Use cases (2)', items: ['UC-1 · Search — GUEST', 'UC-2 · Book — CUSTOMER'] },
      { label: 'Rules (1)', items: ['BKG-INV-001'] },
    ]);
    await fixture.whenStable();
  });

  it('shows every group with its lines, the first one open', () => {
    const groups = [...(fixture.nativeElement as HTMLElement).querySelectorAll('details')];
    expect(groups.map(group => group.querySelector('summary')?.textContent)).toEqual([
      'Use cases (2)',
      'Rules (1)',
    ]);
    expect(groups.map(group => group.open)).toEqual([true, false]);
    expect(groups[0]?.querySelectorAll('li').length).toBe(2);
  });
});
