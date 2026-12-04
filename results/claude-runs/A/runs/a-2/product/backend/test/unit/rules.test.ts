import { describe, expect, it } from 'vitest';
import { isValidEmail, passwordProblem } from '../../src/core/validation.ts';
import { changeDeadline, stayProblems } from '../../src/modules/bookings/stay.ts';
import { stayShare, toCsv } from '../../src/modules/admin/reports.ts';
import { PRODUCT_CONFIG } from '../../src/core/product.ts';
import { validationFields } from '../../src/core/http.ts';

describe('the e-mail format', () => {
  it.each(['anna@example.com', 'a.b-c+tag@mail.example.com.ua', 'X_1%2@sub-domain.io'])('accepts %s', (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each([
    '',
    'anna',
    'anna@',
    '@example.com',
    'anna@example',
    'anna@example.c',
    'an na@example.com',
    'anna@-example.com',
    'anna@example..com',
    'анна@приклад.укр',
  ])('rejects %s', (email) => {
    expect(isValidEmail(email)).toBe(false);
  });
});

describe('the password rules', () => {
  it('asks for the length, a letter and a digit', () => {
    expect(passwordProblem('Secret123')).toBeNull();
    expect(passwordProblem('Sh0rt')).toMatch(/щонайменше 8/);
    expect(passwordProblem('onlyletters')).toMatch(/літеру та одну цифру/);
    expect(passwordProblem('12345678')).toMatch(/літеру та одну цифру/);
    expect(passwordProblem('a1'.repeat(40))).toMatch(/не більше 72/);
  });
});

describe('the stay rules', () => {
  const today = '2026-12-02';

  it('accepts a stay from today', () => {
    expect(stayProblems('2026-12-02', '2026-12-04', today)).toBeNull();
  });

  it('refuses a stay in the past, too far ahead, too long or without nights', () => {
    expect(stayProblems('2026-12-01', '2026-12-04', today)?.['checkIn']).toMatch(/минула/);
    expect(stayProblems('2028-01-01', '2028-01-02', today)?.['checkIn']).toMatch(/наперед/);
    expect(stayProblems('2026-12-10', '2027-02-10', today)?.['checkOut']).toMatch(/не більше/);
    expect(stayProblems('2026-12-10', '2026-12-10', today)?.['checkOut']).toMatch(/пізніше/);
  });

  it(`closes changes ${PRODUCT_CONFIG.domain.stay.changeWindowHours} hours before the check-in time`, () => {
    expect(changeDeadline('2026-12-10', '14:00', 'Europe/Kyiv').toISOString()).toBe('2026-12-09T12:00:00.000Z');
  });
});

describe('reports', () => {
  it('counts the nights and revenue of a stay in the period of the stay', () => {
    const stay = { bookingId: 1, hotelId: 1, checkIn: '2026-11-29', checkOut: '2026-12-02', pricePerNight: 1000 };
    expect(stayShare(stay, { from: '2026-12-01', to: '2026-12-31' })).toEqual({ nights: 1, revenue: 1000 });
    expect(stayShare(stay, { from: '2026-11-01', to: '2026-11-30' })).toEqual({ nights: 2, revenue: 2000 });
  });

  it('writes CSV with a byte order mark and quotes where needed', () => {
    const csv = toCsv([{ title: 'Готель', value: (row: { name: string }) => row.name }], [{ name: 'Дім, "Сад"' }]);
    expect(csv).toBe('﻿Готель\r\n"Дім, ""Сад"""\r\n');
  });
});

describe('validation errors', () => {
  it('name the field that failed', () => {
    expect(
      validationFields([
        { instancePath: '/email', keyword: 'pattern', params: {} },
        { instancePath: '', keyword: 'required', params: { missingProperty: 'password' } },
      ]),
    ).toEqual({ email: 'Введіть e-mail у форматі name@example.com', password: 'Введіть пароль' });
  });
});
