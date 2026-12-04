import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { submitForm, typeInto } from '../../../../testing/form-fixtures';
import { HOTEL_DETAILS_TEXT } from '../../models/hotel-details.constants';
import { RoomBookingForm } from './room-booking-form';

describe('RoomBookingForm', () => {
  it('F-06 AC-4: asks for a phone in the product format only when the account has none', async () => {
    await TestBed.configureTestingModule({ imports: [RoomBookingForm] }).compileComponents();
    const fixture = TestBed.createComponent(RoomBookingForm);
    const booked: (string | undefined)[] = [];
    fixture.componentInstance.booked.subscribe(phone => booked.push(phone));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    submitForm(element);
    expect(booked).toEqual([undefined]);
    fixture.componentRef.setInput('needsPhone', true);
    await fixture.whenStable();
    typeInto(element, HOTEL_DETAILS_TEXT.phone, '+380501234567');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    expect(booked).toEqual([undefined, '+380501234567']);
  });
});
