import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { __Name__List } from './__name__-list';
import { __NAME___LIST_TEXT } from '../../models/__name__-list.constants';

describe('__Name__List', () => {
  let fixture: ComponentFixture<__Name__List>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [__Name__List] }).compileComponents();
    fixture = TestBed.createComponent(__Name__List);
  });

  it('renders one card per item', async () => {
    fixture.componentRef.setInput('items', [
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B' },
    ]);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('h3').length).toBe(2);
  });

  it('shows the empty state', async () => {
    fixture.componentRef.setInput('items', []);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(__NAME___LIST_TEXT.empty);
  });

  it('shows the loading state instead of cards', async () => {
    fixture.componentRef.setInput('items', [{ id: 'a', title: 'A' }]);
    fixture.componentRef.setInput('loading', true);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(__NAME___LIST_TEXT.loading);
    expect(fixture.nativeElement.querySelector('h3')).toBeNull();
  });

  it('re-emits the selected card id', async () => {
    const ids: string[] = [];
    fixture.componentInstance.selected.subscribe(id => ids.push(id));
    fixture.componentRef.setInput('items', [{ id: 'a', title: 'A' }]);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('button').click();
    expect(ids).toEqual(['a']);
  });
});
