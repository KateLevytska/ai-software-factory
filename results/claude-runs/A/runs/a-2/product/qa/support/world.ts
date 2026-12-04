import type { APIRequestContext } from '@playwright/test';
import { ADMIN, PASSWORD, call, lastCode, login, uniqueEmail, uniqueName } from './api-client.ts';

export interface Account {
  email: string;
  password: string;
  token: string;
  id: number;
}

export interface QaHotel {
  id: number;
  name: string;
  city: string;
  rooms: { id: number; number: string; pricePerNight: number; capacity: number }[];
}

/** Builds the data a test needs through the public API, as people would. */
export class World {
  readonly api: APIRequestContext;
  private adminToken: string | null = null;

  constructor(api: APIRequestContext) {
    this.api = api;
  }

  async admin(): Promise<string> {
    this.adminToken ??= await login(this.api, ADMIN.email, ADMIN.password);
    return this.adminToken;
  }

  /** A hotel of its own for the test, so tests never share rooms. */
  async hotel(options: { city?: string; amenities?: string[]; prices?: number[] } = {}): Promise<QaHotel> {
    const token = await this.admin();
    const name = uniqueName('QA Готель');
    const city = options.city ?? 'Київ';
    const created = await call(this.api, 'POST', '/admin/hotels', {
      token,
      data: {
        name,
        city,
        address: 'вул. Тестова, 1',
        timeZone: 'Europe/Kyiv',
        description: 'Готель для автоматичних тестів',
        amenities: options.amenities ?? ['wifi'],
        checkInTime: '14:00',
        checkOutTime: '12:00',
      },
    });
    if (created.status !== 201) throw new Error(`Hotel: ${JSON.stringify(created.json)}`);
    const rooms = [];
    for (const [index, price] of (options.prices ?? [2200, 3500]).entries()) {
      const room = await call(this.api, 'POST', `/admin/hotels/${created.json.id}/rooms`, {
        token,
        data: {
          number: String(101 + index),
          name: `Номер ${101 + index}`,
          category: index === 0 ? 'standard' : 'family',
          capacity: index === 0 ? 2 : 4,
          pricePerNight: price,
          area: 20,
          beds: '1 двоспальне ліжко',
          description: 'Тестовий номер',
          amenities: [],
          active: true,
        },
      });
      if (room.status !== 201) throw new Error(`Room: ${JSON.stringify(room.json)}`);
      rooms.push(room.json);
    }
    return { id: created.json.id, name, city, rooms };
  }

  /** A customer who registered and confirmed the e-mail with the code from the letter. */
  async customer(options: { phone?: string | null } = {}): Promise<Account> {
    const email = uniqueEmail('customer');
    const registered = await call(this.api, 'POST', '/auth/register', {
      data: { firstName: 'Олена', lastName: 'Тестова', email, password: PASSWORD, passwordConfirmation: PASSWORD },
    });
    if (registered.status !== 201) throw new Error(`Register: ${JSON.stringify(registered.json)}`);
    const confirmed = await call(this.api, 'POST', '/auth/confirm-email', { data: { email, code: await lastCode(email) } });
    const token = confirmed.json.token;
    const phone = options.phone === undefined ? '+380501234567' : options.phone;
    if (phone) await call(this.api, 'PATCH', '/me', { token, data: { firstName: 'Олена', lastName: 'Тестова', phone } });
    return { email, password: PASSWORD, token, id: confirmed.json.user.id };
  }

  /** A receptionist added by the admin who set a password with the code from the invitation. */
  async receptionist(hotelId: number): Promise<Account> {
    const email = uniqueEmail('desk');
    const created = await call(this.api, 'POST', '/admin/staff', {
      token: await this.admin(),
      data: { email, firstName: 'Ірина', lastName: 'Рецепція', role: 'receptionist', hotelId },
    });
    if (created.status !== 201) throw new Error(`Staff: ${JSON.stringify(created.json)}`);
    const reset = await call(this.api, 'POST', '/auth/password/reset', {
      data: { email, code: await lastCode(email), password: PASSWORD, passwordConfirmation: PASSWORD },
    });
    return { email, password: PASSWORD, token: reset.json.token, id: created.json.id };
  }
}
