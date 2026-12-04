import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StaySummary } from './stay-summary';

describe('StaySummary', () => {
  let fixture: ComponentFixture<StaySummary>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [StaySummary] }).compileComponents();
    fixture = TestBed.createComponent(StaySummary);
    fixture.componentRef.setInput('checkIn', '10 груд. 2026');
    fixture.componentRef.setInput('checkInTime', '14:00');
    fixture.componentRef.setInput('checkOut', '13 груд. 2026');
    fixture.componentRef.setInput('guests', '2 гості');
    fixture.componentRef.setInput('pricePerNight', '3 200 ₴');
    fixture.componentRef.setInput('nights', '3 ночі');
    fixture.componentRef.setInput('priceForStay', '9 600 ₴');
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-25 AC-2: lists the terms of the stay in the template’s order with the total for the nights', () => {
    const terms = [...element.querySelectorAll('dt')].map(term => term.textContent.trim());
    const values = [...element.querySelectorAll('dd')].map(value => value.textContent.trim());
    expect(terms).toEqual(['Заїзд', 'Виїзд', 'Гості', 'За ніч', 'Разом за 3 ночі']);
    expect(values).toEqual([
      '10 груд. 2026, з 14:00',
      '13 груд. 2026',
      '2 гості',
      '3 200 ₴',
      '9 600 ₴',
    ]);
  });

  it('F-25 AC-2: leaves the check-in time out when the hotel gives none', async () => {
    fixture.componentRef.setInput('checkInTime', null);
    await fixture.whenStable();
    expect(element.querySelector('dd')?.textContent.trim()).toBe('10 груд. 2026');
  });
});
