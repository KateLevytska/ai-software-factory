import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { __Name__Card } from './__name__-card';

describe('__Name__Card', () => {
  let fixture: ComponentFixture<__Name__Card>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [__Name__Card] }).compileComponents();
    fixture = TestBed.createComponent(__Name__Card);
    fixture.componentRef.setInput('item', { id: 'i-1', title: 'First', subtitle: 'Details' });
    await fixture.whenStable();
  });

  it('renders title and subtitle', () => {
    expect(fixture.nativeElement.querySelector('h3')?.textContent?.trim()).toBe('First');
    expect(fixture.nativeElement.textContent).toContain('Details');
  });

  it('emits the item id when opened', () => {
    const ids: string[] = [];
    fixture.componentInstance.selected.subscribe(id => ids.push(id));
    fixture.nativeElement.querySelector('button').click();
    expect(ids).toEqual(['i-1']);
  });
});
