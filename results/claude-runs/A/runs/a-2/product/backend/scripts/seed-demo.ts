/**
 * Fills an empty database with demo hotels, rooms, receptionists and a customer.
 * Run: node --experimental-transform-types scripts/seed-demo.ts
 * It does nothing when the database already has hotels.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { backendRoot, loadConfig } from '../src/core/config.ts';
import { createDb, migrateToLatest } from '../src/core/db.ts';
import { LocalDiskStorage } from '../src/core/storage.ts';
import { hashPassword } from '../src/core/crypto.ts';
import { ensureFirstAdmin } from '../src/setup.ts';

const config = loadConfig();
const db = createDb(config.databaseUrl);
const storage = new LocalDiskStorage(config.uploadsDir);
const samples = path.resolve(backendRoot, '../frontend/public');

const HOTELS = [
  {
    name: 'Хрещатик Резиденс',
    city: 'Київ',
    address: 'вул. Хрещатик, 15',
    amenities: ['wifi', 'breakfast', 'restaurant', 'gym', 'shelter', 'generator', 'conditioner'],
    description:
      'Сучасний готель у самому серці Києва: за кілька хвилин пішки від Майдану Незалежності. Тихі номери з вікнами у внутрішній двір, сніданки з місцевих продуктів і власне укриття.',
    photo: 'samples/cards/card-1.webp',
    slug: 'kyiv',
  },
  {
    name: 'Ратуша Бутік',
    city: 'Львів',
    address: 'пл. Ринок, 7',
    amenities: ['wifi', 'breakfast', 'restaurant', 'pets', 'shelter'],
    description:
      'Бутік-готель у кам’яниці XVIII століття на площі Ринок. Дерев’яні балки, кавові ранки і вид на ратушу з верхніх поверхів.',
    photo: 'samples/cards/card-2.webp',
    slug: 'lviv',
  },
  {
    name: 'Морська Тераса',
    city: 'Одеса',
    address: 'Французький бульвар, 33',
    amenities: ['wifi', 'pool', 'spa', 'parking', 'breakfast', 'conditioner', 'generator'],
    description: 'Готель біля моря з відкритим басейном, СПА та терасою, де сніданок подають до полудня.',
    photo: 'samples/cards/card-3.webp',
    slug: 'odesa',
  },
  {
    name: 'Смерекова Хата',
    city: 'Яремче',
    address: 'вул. Свободи, 120',
    amenities: ['wifi', 'parking', 'breakfast', 'transfer', 'pets', 'spa'],
    description:
      'Затишний гірський готель із каменю та дерева серед смерек. Трансфер до гірськолижних трас, чан і сауна після прогулянок.',
    photo: 'brand/hero-background.webp',
    slug: 'yaremche',
  },
  {
    name: 'Буковинська Брама',
    city: 'Чернівці',
    address: 'вул. Ольги Кобилянської, 21',
    amenities: ['wifi', 'breakfast', 'restaurant', 'parking'],
    description: 'Камерний готель на пішохідній вулиці старих Чернівців, поруч з університетом і театром.',
    photo: 'samples/cards/card-4.webp',
    slug: 'chernivtsi',
  },
];

const ROOMS = [
  {
    number: '101',
    name: 'Стандарт з двоспальним ліжком',
    category: 'standard',
    capacity: 2,
    price: 1800,
    area: 18,
    beds: '1 двоспальне ліжко',
  },
  {
    number: '102',
    name: 'Стандарт з двома ліжками',
    category: 'standard',
    capacity: 2,
    price: 1900,
    area: 20,
    beds: '2 односпальні ліжка',
  },
  {
    number: '201',
    name: 'Покращений з балконом',
    category: 'superior',
    capacity: 2,
    price: 2600,
    area: 24,
    beds: '1 двоспальне ліжко',
  },
  { number: '202', name: 'Сімейний', category: 'family', capacity: 4, price: 3400, area: 32, beds: '1 двоспальне ліжко, диван' },
  {
    number: '301',
    name: 'Делюкс з видом',
    category: 'deluxe',
    capacity: 3,
    price: 4200,
    area: 36,
    beds: '1 king-size ліжко, крісло-ліжко',
  },
  { number: '401', name: 'Люкс', category: 'suite', capacity: 4, price: 6900, area: 55, beds: '1 king-size ліжко, диван' },
];
const PRICE_FACTOR: Record<string, number> = { kyiv: 1.2, lviv: 1, odesa: 1.1, yaremche: 0.9, chernivtsi: 0.8 };

async function photo(file: string, folder: string): Promise<string> {
  return storage.put(folder, await readFile(path.join(samples, file)), 'webp');
}

await migrateToLatest(db);
await ensureFirstAdmin(db, config.firstAdmin);
const existing = await db.selectFrom('hotels').select('id').limit(1).executeTakeFirst();
if (existing) {
  console.log('The database already has hotels: nothing to seed.');
} else {
  const deskPassword = await hashPassword('Desk12345');
  for (const hotel of HOTELS) {
    const { id } = await db
      .insertInto('hotels')
      .values({
        name: hotel.name,
        city: hotel.city,
        address: hotel.address,
        time_zone: 'Europe/Kyiv',
        description: hotel.description,
        amenities: hotel.amenities,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    const gallery = [hotel.photo, 'brand/auth-background.webp', 'brand/resource-background.webp'];
    for (const [position, file] of gallery.entries()) {
      await db
        .insertInto('photos')
        .values({ hotel_id: id, room_id: null, storage_key: await photo(file, 'hotels'), position })
        .execute();
    }
    for (const room of ROOMS) {
      const { id: roomId } = await db
        .insertInto('rooms')
        .values({
          hotel_id: id,
          number: room.number,
          name: room.name,
          category: room.category,
          capacity: room.capacity,
          price_per_night: Math.round((room.price * (PRICE_FACTOR[hotel.slug] ?? 1)) / 50) * 50,
          area: room.area,
          beds: room.beds,
          description: 'Кондиціонер, сейф, чайник, халати та капці, ванна кімната з душем.',
          amenities: ['Кондиціонер', 'Сейф', 'Чайник', 'Фен'],
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      await db
        .insertInto('photos')
        .values({
          hotel_id: null,
          room_id: roomId,
          storage_key: await photo('brand/profile-background.webp', 'rooms'),
          position: 0,
        })
        .execute();
    }
    await db
      .insertInto('users')
      .values({
        email: `desk.${hotel.slug}@yourchoice.ua`,
        password_hash: deskPassword,
        first_name: 'Рецепція',
        last_name: hotel.city,
        role: 'receptionist',
        hotel_id: id,
        phone: null,
        photo_key: null,
        email_confirmed_at: new Date(),
      })
      .execute();
  }
  await db
    .insertInto('users')
    .values({
      email: 'guest@yourchoice.ua',
      password_hash: await hashPassword('Guest12345'),
      first_name: 'Олена',
      last_name: 'Коваль',
      role: 'customer',
      hotel_id: null,
      phone: '+380501234567',
      photo_key: null,
      email_confirmed_at: new Date(),
    })
    .execute();
  console.log(`Seeded ${HOTELS.length} hotels with ${ROOMS.length} rooms each, a receptionist per hotel and a customer.`);
}
await db.destroy();
