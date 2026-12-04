// Builders the page specs share (FE-TEST-06): fields found as a person finds them, a session.
import { Provider } from '@angular/core';
import { SESSION_STORAGE } from '@core/auth/session-storage.config';
import { Role, Session, UserStatus } from '@shared/api/generated/api-models';

/** The input a person finds by its name (its label or, with hidden labels, its placeholder). */
export function findField(
  element: HTMLElement,
  name: string
): HTMLInputElement | HTMLTextAreaElement {
  const fields = [
    ...element.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
  ];
  const field = fields.find(
    item =>
      item.getAttribute('placeholder') === name ||
      item.getAttribute('aria-label') === name ||
      item.labels?.[0]?.textContent?.trim() === name
  );
  if (!field) throw new Error(`no field named ${name}`);
  return field;
}

/** Types a value into a field and leaves it, as a person does. */
export function typeInto(element: HTMLElement, name: string, value: string): void {
  const field = findField(element, name);
  field.value = value;
  field.dispatchEvent(new Event('input'));
  field.dispatchEvent(new Event('blur'));
}

/** Submits the first form of the element. */
export function submitForm(element: HTMLElement): void {
  element.querySelector('form')?.dispatchEvent(new Event('submit'));
}

/** A session of the role as the API answers it. */
export function buildSession(role: Role): Session {
  return {
    accessToken: 'access',
    refreshToken: 'refresh',
    expiresIn: 900,
    user: {
      id: 'user-1',
      email: 'olena@mail.com',
      emailConfirmed: false,
      firstName: 'Олена',
      lastName: 'Коваль',
      phone: null,
      role,
      status: UserStatus.Active,
      photoUrl: null,
      hotels: [],
    },
  };
}

/** A session store of the spec's own, so no session leaks from one test into the next. */
export function provideMemorySession(): Provider {
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  } as unknown as Storage;
  return { provide: SESSION_STORAGE, useValue: storage };
}
