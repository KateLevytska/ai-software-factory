import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { TaskPriority } from '@contracts';
import { PriorityPicker } from './priority-picker';

describe('PriorityPicker', () => {
  let fixture: ComponentFixture<PriorityPicker>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PriorityPicker] }).compileComponents();
    fixture = TestBed.createComponent(PriorityPicker);
    fixture.componentRef.setInput('taskId', 'F-05');
  });

  it('shows medium when no priority is set, and reports a new one', async () => {
    const chosen: TaskPriority[] = [];
    fixture.componentInstance.changed.subscribe(item => chosen.push(item));
    await fixture.whenStable();
    const select: HTMLSelectElement = (fixture.nativeElement as HTMLElement).querySelector(
      'select'
    )!;
    expect(fixture.nativeElement.querySelector('[data-priority]').dataset['priority']).toBe(
      'medium'
    );
    select.value = 'high';
    select.dispatchEvent(new Event('change'));
    expect(chosen).toEqual(['high']);
  });
});
