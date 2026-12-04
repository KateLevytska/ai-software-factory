import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { __Name__Filter } from './__name__-filter';
import { __Name__FilterValue } from '../../models/__name__-list.model';

describe('__Name__Filter', () => {
  let fixture: ComponentFixture<__Name__Filter>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [__Name__Filter] }).compileComponents();
    fixture = TestBed.createComponent(__Name__Filter);
    fixture.componentRef.setInput('value', { query: 'start' });
    await fixture.whenStable();
  });

  it('shows the current filter value', () => {
    expect(fixture.nativeElement.querySelector('input').value).toBe('start');
  });

  it('emits the edited filter on submit', async () => {
    const applied: __Name__FilterValue[] = [];
    fixture.componentInstance.applied.subscribe(value => applied.push(value));
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.value = 'sea view';
    input.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(applied).toEqual([{ query: 'sea view' }]);
  });
});
