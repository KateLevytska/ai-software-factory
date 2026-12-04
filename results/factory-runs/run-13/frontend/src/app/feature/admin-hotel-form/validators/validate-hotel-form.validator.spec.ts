import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { HOTEL_FORM_TEXT } from '../models/hotel-form.constants';
import {
  EMPTY_HOTEL_FORM,
  type HotelFormModel,
  type HotelFormRefusals,
} from '../models/hotel-form.model';
import { validateHotelForm } from './validate-hotel-form.validator';

const VALID: HotelFormModel = {
  ...EMPTY_HOTEL_FORM,
  name: 'Forest Lodge',
  city: 'Яремче',
  country: 'Україна',
  stars: '4',
  timeZone: 'Europe/Kyiv',
  mapLink: 'https://maps.app.goo.gl/x',
};

const build = (values: Partial<HotelFormModel>, refusals: HotelFormRefusals = {}) =>
  TestBed.runInInjectionContext(() =>
    form(signal({ ...VALID, ...values }), path => validateHotelForm(path, () => refusals))
  );

describe('validateHotelForm', () => {
  it('F-34 AC-3 @BKG-INV-004: a complete form is valid, and an empty one is not: no zone, no name, no link', () => {
    expect(build({})().valid()).toBe(true);
    const empty = build({ ...EMPTY_HOTEL_FORM });
    expect(empty().invalid()).toBe(true);
    expect(empty.timeZone().errors()[0]?.message).toBe(HOTEL_FORM_TEXT.timeZoneRequired);
    expect(empty.name().errors()[0]?.message).toBe(HOTEL_FORM_TEXT.nameRequired);
    expect(empty.mapLink().errors()[0]?.message).toBe(HOTEL_FORM_TEXT.mapLinkRequired);
  });

  it('F-34 AC-3 @BKG-INV-004: blank text is not a value, and the check-in time must be HH:MM', () => {
    expect(build({ name: '   ' }).name().errors()[0]?.message).toBe(HOTEL_FORM_TEXT.nameRequired);
    expect(build({ checkInTime: '25:00' }).checkInTime().errors()[0]?.message).toBe(
      HOTEL_FORM_TEXT.arrivalInvalid
    );
    expect(build({ checkInTime: '9:30' }).checkInTime().valid()).toBe(false);
    expect(build({ checkInTime: '09:30' }).checkInTime().valid()).toBe(true);
  });

  it('F-34 AC-4: shows what the server refused at its field while the field holds the value sent', () => {
    const refusals: HotelFormRefusals = {
      mapLink: {
        sentValue: VALID.mapLink,
        error: { kind: 'mapLink', message: HOTEL_FORM_TEXT.refused.mapLink },
      },
      receptionistIds: {
        sentValue: 'r-1',
        error: { kind: 'receptionistIds', message: HOTEL_FORM_TEXT.refused.receptionistIds },
      },
    };

    expect(build({}, refusals).mapLink().errors()[0]?.message).toBe(
      HOTEL_FORM_TEXT.refused.mapLink
    );
    expect(build({ mapLink: 'https://other' }, refusals).mapLink().errors()).toEqual([]);
    expect(
      build({ receptionistIds: ['r-1'] }, refusals)
        .receptionistIds()
        .errors()
    ).toHaveLength(1);
    expect(
      build({ receptionistIds: ['r-2'] }, refusals)
        .receptionistIds()
        .errors()
    ).toEqual([]);
  });
});
