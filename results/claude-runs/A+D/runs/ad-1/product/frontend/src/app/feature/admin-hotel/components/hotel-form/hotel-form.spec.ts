import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { submitForm, typeInto } from '../../../../testing/form-fixtures';
import { HotelFormValue } from '../../models/hotel-form-value.model';
import { HOTEL_FORM_TEXT } from '../../models/admin-hotel.constants';
import { buildHotelFormValue } from '../../utils/build-hotel-form-value.util';
import { HotelForm } from './hotel-form';

describe('HotelForm', () => {
  let fixture: ComponentFixture<HotelForm>;
  let saved: HotelFormValue[];
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HotelForm] }).compileComponents();
    fixture = TestBed.createComponent(HotelForm);
    fixture.componentRef.setInput('initial', buildHotelFormValue(null, 'Europe/Kyiv'));
    fixture.componentRef.setInput('timeZones', ['Europe/Kyiv', 'UTC']);
    fixture.componentRef.setInput('receptionists', [{ label: 'Олена', value: 'staff-1' }]);
    saved = [];
    fixture.componentInstance.saved.subscribe(value => saved.push(value));
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  const findSave = () =>
    [...element.querySelectorAll('button')].find(
      button => button.textContent?.trim() === HOTEL_FORM_TEXT.save
    );

  it('F-09 AC-1: saves nothing until the name, the city and the country are given @BKG-RES-003', async () => {
    expect(findSave()?.disabled).toBe(true);
    expect(fixture.componentInstance.isDirty()).toBe(false);
    typeInto(element, HOTEL_FORM_TEXT.name, 'Опера');
    typeInto(element, HOTEL_FORM_TEXT.city, 'Львів');
    typeInto(element, HOTEL_FORM_TEXT.country, 'Україна');
    await fixture.whenStable();
    expect(findSave()?.disabled).toBe(false);
    expect(fixture.componentInstance.isDirty()).toBe(true);
    submitForm(element);
    await fixture.whenStable();
    expect(saved[0]).toMatchObject({ name: 'Опера', city: 'Львів', timeZone: 'Europe/Kyiv' });
    fixture.componentInstance.markSaved();
    expect(fixture.componentInstance.isDirty()).toBe(false);
  });

  it('F-09 AC-1: waits for the photos being sent', async () => {
    fixture.componentRef.setInput('initial', {
      ...buildHotelFormValue(null, 'UTC'),
      name: 'Опера',
      city: 'Львів',
      country: 'Україна',
    });
    fixture.componentRef.setInput('photosBusy', true);
    await fixture.whenStable();
    expect(findSave()?.disabled).toBe(true);
  });

  it('F-09 AC-5: says when no receptionist can be assigned @BKG-STAFF-001', async () => {
    fixture.componentRef.setInput('receptionists', []);
    await fixture.whenStable();
    expect(element.textContent).toContain(HOTEL_FORM_TEXT.noReceptionists);
  });
});
