import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { RoomDetailsViewModel } from '@shared/models/room-details.model';
import type { StaySummaryViewModel } from '@shared/models/stay-summary.model';
import { RoomDetails } from './room-details';

const ROOM: RoomDetailsViewModel = {
  name: 'Номер із видом на ліс',
  categoryText: 'Двомісний',
  factsText: '1 кімната · 2 гості · 22 м²',
  description: 'Тиха кімната з видом на ліс.',
  features: ['wifi', 'balcony'],
  photos: [],
};
const STAY: StaySummaryViewModel = {
  checkIn: '10 груд. 2026 р.',
  checkInTime: '14:00',
  checkOut: '13 груд. 2026 р.',
  guests: '2 гості',
  pricePerNight: '3 200 ₴',
  nights: '3 ночі',
  total: '9 600 ₴',
};

describe('RoomDetails', () => {
  let fixture: ComponentFixture<RoomDetails>;
  let element: HTMLElement;

  async function show(room: RoomDetailsViewModel): Promise<void> {
    fixture.componentRef.setInput('room', room);
    fixture.componentRef.setInput('stay', STAY);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RoomDetails] }).compileComponents();
    fixture = TestBed.createComponent(RoomDetails);
    element = fixture.nativeElement as HTMLElement;
  });

  it('F-22 AC-1: shows the category, the facts, the description, the features as words and the stay with its price', async () => {
    await show(ROOM);

    const text = element.textContent ?? '';
    for (const part of [
      'Двомісний',
      '1 кімната · 2 гості · 22 м²',
      'Тиха кімната',
      'Wi-Fi',
      '9 600 ₴',
      '3 200 ₴',
    ])
      expect(text).toContain(part);
    expect(element.querySelector('ht-room-photos')).not.toBeNull();
  });

  it('F-22 AC-1: a room without a description leaves no empty line', async () => {
    await show({ ...ROOM, description: '' });

    expect(element.querySelector('p.text-body')).toBeNull();
  });
});
