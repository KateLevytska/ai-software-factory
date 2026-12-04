import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminRoom, RoomFeature, RoomInput } from '@shared/api/generated/api-models';
import { ROOM_FORM_TEXT } from '../../models/admin-hotel.constants';
import { RoomFormDialog } from './room-form-dialog';

const ROOM = {
  id: 'room-1',
  hotelId: 'hotel-1',
  name: 'Люкс 1',
  category: 'Люкс',
  rooms: 2,
  capacity: 3,
  size: 40,
  features: [RoomFeature.Balcony],
  description: 'З видом',
  pricePerNight: '2500.00',
  currency: 'UAH',
  photos: [{ key: 'a.webp', url: '/files/a.webp' }],
} as AdminRoom;

describe('RoomFormDialog', () => {
  let fixture: ComponentFixture<RoomFormDialog>;
  let saved: RoomInput[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoomFormDialog],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(RoomFormDialog);
    fixture.componentRef.setInput('visible', true);
    saved = [];
    fixture.componentInstance.saved.subscribe(room => saved.push(room));
  });

  const findSave = () =>
    [...document.querySelectorAll<HTMLButtonElement>('.p-dialog button')].find(
      button => button.textContent?.trim() === ROOM_FORM_TEXT.save
    );

  it('F-09 AC-3: opens a changed room with its values and saves it with its photos @BKG-RES-003', async () => {
    fixture.componentRef.setInput('room', ROOM);
    await fixture.whenStable();
    expect(document.querySelector('.p-dialog')?.textContent).toContain(ROOM_FORM_TEXT.editTitle);
    document.querySelector('.p-dialog form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(saved[0]).toMatchObject({
      name: 'Люкс 1',
      pricePerNight: '2500.00',
      features: [RoomFeature.Balcony],
      photos: ['a.webp'],
    });
  });

  it('F-09 AC-3: a new room saves nothing until it is named and priced', async () => {
    await fixture.whenStable();
    expect(document.querySelector('.p-dialog')?.textContent).toContain(ROOM_FORM_TEXT.addTitle);
    expect(findSave()?.disabled).toBe(true);
  });
});
