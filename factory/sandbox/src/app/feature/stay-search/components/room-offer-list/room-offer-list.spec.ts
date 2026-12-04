import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RoomOfferList } from './room-offer-list';
import { ROOM_OFFER_LIST_TEXT } from '../../models/room-offer-list.model';

describe('RoomOfferList', () => {
  let fixture: ComponentFixture<RoomOfferList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RoomOfferList] }).compileComponents();
    fixture = TestBed.createComponent(RoomOfferList);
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
    expect(fixture.nativeElement.textContent).toContain(ROOM_OFFER_LIST_TEXT.empty);
  });

  it('shows the loading state instead of cards', async () => {
    fixture.componentRef.setInput('items', [{ id: 'a', title: 'A' }]);
    fixture.componentRef.setInput('loading', true);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(ROOM_OFFER_LIST_TEXT.loading);
    expect(fixture.nativeElement.querySelector('h3')).toBeNull();
  });

  it('re-emits the selected card id', async () => {
    const ids: string[] = [];
    fixture.componentInstance.selected.subscribe(id => ids.push(id));
    fixture.componentRef.setInput('items', [{ id: 'a', title: 'A' }]);
    await fixture.whenStable();
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    expect(ids).toEqual(['a']);
  });
});
