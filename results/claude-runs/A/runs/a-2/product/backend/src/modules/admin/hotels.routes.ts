import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type, type Static } from '@sinclair/typebox';
import { IdParams } from '../../core/schemas.ts';
import { requireRole } from '../../core/auth.ts';
import { AppError, invalid, notFound } from '../../core/errors.ts';
import { isValidTimeZone } from '../../core/dates.ts';
import { PRODUCT_CONFIG } from '../../core/product.ts';
import { fileUrl } from '../../core/storage.ts';
import type { Db } from '../../core/db.ts';
import { photosOf, presentRoom } from '../catalog/queries.ts';
import { readImage } from '../files/routes.ts';

const Time = Type.String({ pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' });
const Text = (max: number) => Type.String({ minLength: 1, maxLength: max });

const HotelInput = Type.Object({
  name: Text(120),
  city: Text(80),
  address: Text(200),
  timeZone: Text(64),
  description: Type.String({ maxLength: 5000 }),
  amenities: Type.Array(Type.String({ maxLength: 40 }), { maxItems: 40 }),
  checkInTime: Time,
  checkOutTime: Time,
});
type HotelInput = Static<typeof HotelInput>;

const RoomInput = Type.Object({
  number: Text(20),
  name: Text(120),
  category: Text(40),
  capacity: Type.Integer({ minimum: 1, maximum: PRODUCT_CONFIG.domain.stay.maxGuestsPerRoom }),
  pricePerNight: Type.Integer({ minimum: 1, maximum: 10_000_000 }),
  area: Type.Union([Type.Integer({ minimum: 1, maximum: 10_000 }), Type.Null()]),
  beds: Type.String({ maxLength: 120 }),
  description: Type.String({ maxLength: 5000 }),
  amenities: Type.Array(Type.String({ maxLength: 40 }), { maxItems: 40 }),
  active: Type.Boolean(),
});
type RoomInput = Static<typeof RoomInput>;

const PhotoParams = Type.Object({ photoId: Type.Integer({ minimum: 1 }) });

function hotelValues(input: HotelInput) {
  if (!isValidTimeZone(input.timeZone)) throw invalid({ timeZone: 'Виберіть часовий пояс зі списку' });
  const known = new Set(PRODUCT_CONFIG.catalog.amenities.map((amenity) => amenity.code));
  const unknown = input.amenities.find((code) => !known.has(code));
  if (unknown) throw invalid({ amenities: 'Виберіть зручності зі списку' });
  return {
    name: input.name.trim(),
    city: input.city.trim(),
    address: input.address.trim(),
    time_zone: input.timeZone,
    description: input.description.trim(),
    amenities: [...new Set(input.amenities)],
    check_in_time: input.checkInTime,
    check_out_time: input.checkOutTime,
  };
}

function roomValues(input: RoomInput) {
  const categories = new Set(PRODUCT_CONFIG.catalog.roomCategories.map((category) => category.code));
  if (!categories.has(input.category)) throw invalid({ category: 'Виберіть категорію зі списку' });
  return {
    number: input.number.trim(),
    name: input.name.trim(),
    category: input.category,
    capacity: input.capacity,
    price_per_night: input.pricePerNight,
    area: input.area,
    beds: input.beds.trim(),
    description: input.description.trim(),
    amenities: [...new Set(input.amenities.map((amenity) => amenity.trim()).filter(Boolean))],
    active: input.active,
  };
}

const duplicateRoom = () =>
  new AppError(409, 'ROOM_NUMBER_TAKEN', 'Номер з таким позначенням уже є в готелі', {
    number: 'Номер з таким позначенням уже є в цьому готелі. Введіть інше позначення',
  });

async function adminHotel(db: Db, id: number) {
  const hotel = await db.selectFrom('hotels').selectAll().where('id', '=', id).executeTakeFirst();
  if (!hotel) throw notFound('Готель не знайдено');
  const [photos, rooms] = await Promise.all([
    photosOf(db, { hotelId: id }),
    db
      .selectFrom('rooms')
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .where('hotel_id', '=', id)
      .executeTakeFirstOrThrow(),
  ]);
  return {
    id: hotel.id,
    name: hotel.name,
    city: hotel.city,
    address: hotel.address,
    timeZone: hotel.time_zone,
    description: hotel.description,
    amenities: hotel.amenities,
    checkInTime: hotel.check_in_time.slice(0, 5),
    checkOutTime: hotel.check_out_time.slice(0, 5),
    photos: photos.map(({ id: photoId, url }) => ({ id: photoId, url })),
    roomsCount: Number(rooms.count),
  };
}

/** Adds a photo after the last one of its hotel or room. */
async function addPhoto(db: Db, owner: { hotel_id: number; room_id: null } | { hotel_id: null; room_id: number }, key: string) {
  const column = owner.hotel_id === null ? 'room_id' : 'hotel_id';
  const ownerId = owner.hotel_id ?? owner.room_id;
  const last = await db
    .selectFrom('photos')
    .select((eb) => eb.fn.max<number | null>('position').as('position'))
    .where(column, '=', ownerId)
    .executeTakeFirstOrThrow();
  return db
    .insertInto('photos')
    .values({ ...owner, storage_key: key, position: (last.position ?? -1) + 1 })
    .returning(['id', 'storage_key'])
    .executeTakeFirstOrThrow();
}

/** Hotels, rooms and their photos, managed by admins. */
export const adminHotelRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const { db, storage } = app.deps;

  app.addHook('onRequest', async (request) => {
    requireRole(request, 'admin');
  });

  app.get('/hotels', async () => {
    const hotels = await db.selectFrom('hotels').select('id').orderBy('city').orderBy('name').execute();
    return Promise.all(hotels.map((hotel) => adminHotel(db, hotel.id)));
  });

  app.get('/hotels/:id', { schema: { params: IdParams } }, async (request) => adminHotel(db, request.params.id));

  app.post('/hotels', { schema: { body: HotelInput } }, async (request, reply) => {
    const hotel = await db.insertInto('hotels').values(hotelValues(request.body)).returning('id').executeTakeFirstOrThrow();
    return reply.status(201).send(await adminHotel(db, hotel.id));
  });

  app.put('/hotels/:id', { schema: { params: IdParams, body: HotelInput } }, async (request) => {
    const result = await db
      .updateTable('hotels')
      .set(hotelValues(request.body))
      .where('id', '=', request.params.id)
      .executeTakeFirst();
    if (result.numUpdatedRows === 0n) throw notFound('Готель не знайдено');
    return adminHotel(db, request.params.id);
  });

  app.post('/hotels/:id/photos', { schema: { params: IdParams } }, async (request, reply) => {
    await adminHotel(db, request.params.id);
    const { data, extension } = readImage(request);
    const key = await storage.put('hotels', data, extension);
    const photo = await addPhoto(db, { hotel_id: request.params.id, room_id: null }, key);
    return reply.status(201).send({ id: photo.id, url: fileUrl(photo.storage_key) });
  });

  app.delete('/photos/:photoId', { schema: { params: PhotoParams } }, async (request, reply) => {
    const photo = await db
      .deleteFrom('photos')
      .where('id', '=', request.params.photoId)
      .returning('storage_key')
      .executeTakeFirst();
    if (!photo) throw notFound('Фото не знайдено');
    await storage.delete(photo.storage_key);
    return reply.status(204).send();
  });

  app.get('/hotels/:id/rooms', { schema: { params: IdParams } }, async (request) => {
    const rooms = await db.selectFrom('rooms').selectAll().where('hotel_id', '=', request.params.id).orderBy('number').execute();
    const photos = await photosOf(db, { roomIds: rooms.map((room) => room.id) });
    return rooms.map((room) =>
      presentRoom(
        room,
        photos.filter((photo) => photo.roomId === room.id),
        null,
      ),
    );
  });

  app.post('/hotels/:id/rooms', { schema: { params: IdParams, body: RoomInput } }, async (request, reply) => {
    await adminHotel(db, request.params.id);
    try {
      const room = await db
        .insertInto('rooms')
        .values({ ...roomValues(request.body), hotel_id: request.params.id })
        .returningAll()
        .executeTakeFirstOrThrow();
      return reply.status(201).send(presentRoom(room, [], null));
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw duplicateRoom();
      throw error;
    }
  });

  app.put('/rooms/:id', { schema: { params: IdParams, body: RoomInput } }, async (request) => {
    try {
      const room = await db
        .updateTable('rooms')
        .set(roomValues(request.body))
        .where('id', '=', request.params.id)
        .returningAll()
        .executeTakeFirst();
      if (!room) throw notFound('Номер не знайдено');
      const photos = await photosOf(db, { roomIds: [room.id] });
      return presentRoom(room, photos, null);
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw duplicateRoom();
      throw error;
    }
  });

  app.post('/rooms/:id/photos', { schema: { params: IdParams } }, async (request, reply) => {
    const room = await db.selectFrom('rooms').select('id').where('id', '=', request.params.id).executeTakeFirst();
    if (!room) throw notFound('Номер не знайдено');
    const { data, extension } = readImage(request);
    const key = await storage.put('rooms', data, extension);
    const photo = await addPhoto(db, { hotel_id: null, room_id: room.id }, key);
    return reply.status(201).send({ id: photo.id, url: fileUrl(photo.storage_key) });
  });
};
