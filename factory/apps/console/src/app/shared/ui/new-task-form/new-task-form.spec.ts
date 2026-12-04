import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { NewTaskRequest } from '@contracts';
import { NewTaskForm } from './new-task-form';

describe('NewTaskForm', () => {
  let fixture: ComponentFixture<NewTaskForm>;
  const created: NewTaskRequest[] = [];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [NewTaskForm] }).compileComponents();
    fixture = TestBed.createComponent(NewTaskForm);
    fixture.componentRef.setInput('roles', [
      {
        role: 'frontend-agent',
        label: 'Frontend Agent',
        kinds: ['New presentational component', 'Form'],
      },
    ]);
    fixture.componentRef.setInput('tasks', [{ id: 'F-01', label: 'F-01 · Theme' }]);
    fixture.componentInstance.created.subscribe(request => created.push(request));
    await fixture.whenStable();
  });

  const getElement = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const type = (selector: string, value: string) => {
    const field = getElement().querySelector(selector) as HTMLInputElement | HTMLTextAreaElement;
    field.value = value;
    field.dispatchEvent(new Event('input'));
  };

  it('says what is missing, then reports the task with numbered criteria from the lines', async () => {
    expect(getElement().querySelector('[data-missing]')?.textContent).toContain('title');
    type('#new-task-title', 'Footer phone');
    type('#new-task-description', 'Guests call the hotel from the footer.');
    type(
      '#new-task-criteria',
      '- The phone is a tel: link\n\n2. It shows the chain phone without a hotel'
    );
    await fixture.whenStable();
    expect(getElement().querySelector('[data-missing]')).toBeNull();
    (getElement().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(created.at(-1)).toEqual({
      role: 'frontend-agent',
      kind: 'New presentational component',
      title: 'Footer phone',
      description: 'Guests call the hotel from the footer.',
      acceptanceCriteria: ['The phone is a tel: link', 'It shows the chain phone without a hotel'],
      dependsOn: [],
      priority: 'medium',
    });
  });
});
