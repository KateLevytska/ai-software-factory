import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ListView } from '@shared/models/list-view.enum';
import { ChangeChoice } from './change-choice';

describe('ChangeChoice', () => {
  let fixture: ComponentFixture<ChangeChoice>;

  const show = async (view: ListView): Promise<HTMLElement> => {
    fixture.componentRef.setInput('view', view);
    await fixture.whenStable();
    return fixture.nativeElement;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ChangeChoice] }).compileComponents();
    fixture = TestBed.createComponent(ChangeChoice);
    fixture.componentRef.setInput('label', 'Готель');
    fixture.componentRef.setInput('options', [{ value: 'h-1', label: 'Forest Lodge' }]);
    fixture.componentRef.setInput('emptyTitle', 'Немає вільних готелів');
  });

  it('F-26 AC-2: shows the loading state while the choices are read, and no select', async () => {
    const element = await show(ListView.Loading);
    expect(element.querySelector('[role="status"]')).not.toBeNull();
    expect(element.querySelector('ht-select-field')).toBeNull();
  });

  it('F-26 AC-2: a failed read says so and the retry is reported', async () => {
    const element = await show(ListView.Error);
    let retried = 0;
    fixture.componentInstance.retried.subscribe(() => retried++);
    expect(element.textContent).toContain('Не вдалося завантажити варіанти');
    element.querySelector('button')?.click();
    expect(retried).toBe(1);
  });

  it('F-26 AC-2: says nothing is offered, with its own words', async () => {
    expect((await show(ListView.Empty)).textContent).toContain('Немає вільних готелів');
  });

  it('F-26 AC-2: offers the choices in a select once they have come', async () => {
    expect((await show(ListView.Loaded)).querySelector('ht-select-field')).not.toBeNull();
  });
});
