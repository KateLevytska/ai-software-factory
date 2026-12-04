import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RoomOfferCard } from './room-offer-card';

describe('RoomOfferCard', () => {
  let fixture: ComponentFixture<RoomOfferCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RoomOfferCard] }).compileComponents();
    fixture = TestBed.createComponent(RoomOfferCard);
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
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    expect(ids).toEqual(['i-1']);
  });
});
