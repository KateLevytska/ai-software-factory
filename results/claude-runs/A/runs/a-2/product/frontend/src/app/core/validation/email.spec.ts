import { isValidEmail } from './email';

describe('the agreed e-mail format', () => {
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
  ])('rejects %s', (email) => {
    expect(isValidEmail(email)).toBe(false);
  });
});
