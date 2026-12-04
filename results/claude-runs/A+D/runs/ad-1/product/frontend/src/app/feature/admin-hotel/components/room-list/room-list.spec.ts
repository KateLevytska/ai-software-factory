import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { AdminRoom, RoomFeature } from '@shared/api/generated/api-models';
import { ROOM_LIST_TEXT } from '../../models/admin-hotel.constants';
import { RoomList } from './room-list';

const ROOM = {
  id: 'room-1',
  name: 'Люкс 1',
  category: 'Люкс',
  rooms: 2,
  capacity: 3,
  size: 40,
  features: [RoomFeature.Balcony, RoomFeature.Wifi],
  pricePerNight: '2500.00',
  currency: 'UAH',
  photos: [],
} as unknown as AdminRoom;

describe('RoomList', () => {
  it('F-09 AC-3: shows each room’s facts and passes on Add, Change and Delete @BKG-RES-003', async () => {
    await TestBed.configureTestingModule({ imports: [RoomList] }).compileComponents();
    const fixture = TestBed.createComponent(RoomList);
    fixture.componentRef.setInput('rooms', [ROOM]);
    const asked: string[] = [];
    fixture.componentInstance.addRequested.subscribe(() => asked.push('add'));
    fixture.componentInstance.editRequested.subscribe(room => asked.push(`edit ${room.id}`));
    fixture.componentInstance.deleteRequested.subscribe(room => asked.push(`delete ${room.id}`));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain(ROOM_LIST_TEXT.facts(2, 3, 40));
    for (const label of [ROOM_LIST_TEXT.add, ROOM_LIST_TEXT.edit, ROOM_LIST_TEXT.remove])
      [...element.querySelectorAll('button')]
        .find(button => button.textContent?.trim() === label)
        ?.click();
    expect(asked).toEqual(['add', 'edit room-1', 'delete room-1']);
  });

  it('F-09 AC-3: says when the hotel has no room', async () => {
    await TestBed.configureTestingModule({ imports: [RoomList] }).compileComponents();
    const fixture = TestBed.createComponent(RoomList);
    fixture.componentRef.setInput('rooms', []);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(ROOM_LIST_TEXT.empty);
  });
});
