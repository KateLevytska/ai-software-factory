// Hotels, their receptionists, rooms and photos (docs/architecture/data-model.md).
// A hotel or a room is never removed once it had a booking: `deleted_at` hides it (BKG-RES-003).
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('hotels')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('name', 'text', column => column.notNull())
    .addColumn('city', 'text', column => column.notNull())
    .addColumn('country', 'text', column => column.notNull())
    .addColumn('stars', 'integer', column => column.notNull())
    .addColumn('description', 'text', column => column.notNull())
    .addColumn('amenities', sql`text[]`, column => column.notNull().defaultTo(sql`'{}'`))
    .addColumn('time_zone', 'text', column => column.notNull())
    .addColumn('check_in_time', 'time', column => column.notNull())
    .addColumn('map_link', 'text', column => column.notNull())
    .addColumn('latitude', 'double precision', column => column.notNull())
    .addColumn('longitude', 'double precision', column => column.notNull())
    .addColumn('created_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .addColumn('deleted_at', 'timestamptz')
    .addPrimaryKeyConstraint('pk_hotels', ['id'])
    .addCheckConstraint('ck_hotels_stars', sql`stars BETWEEN 1 AND 5`)
    .execute();

  await db.schema
    .createTable('hotel_receptionists')
    .addColumn('hotel_id', 'uuid', column => column.notNull())
    .addColumn('user_id', 'uuid', column => column.notNull())
    .addPrimaryKeyConstraint('pk_hotel_receptionists', ['hotel_id', 'user_id'])
    .addForeignKeyConstraint('fk_hotel_receptionists_hotel', ['hotel_id'], 'hotels', ['id'])
    .addForeignKeyConstraint('fk_hotel_receptionists_user', ['user_id'], 'users', ['id'])
    .execute();
  await db.schema
    .createIndex('ix_hotel_receptionists_user_id')
    .on('hotel_receptionists')
    .column('user_id')
    .execute();

  await db.schema
    .createTable('rooms')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('hotel_id', 'uuid', column => column.notNull())
    .addColumn('name', 'text', column => column.notNull())
    .addColumn('category', 'text', column => column.notNull())
    .addColumn('rooms_count', 'integer', column => column.notNull())
    .addColumn('capacity', 'integer', column => column.notNull())
    .addColumn('area', 'double precision', column => column.notNull())
    .addColumn('features', sql`text[]`, column => column.notNull().defaultTo(sql`'{}'`))
    .addColumn('description', 'text', column => column.notNull().defaultTo(''))
    .addColumn('price_per_night', sql`numeric(12, 2)`, column => column.notNull())
    .addColumn('created_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .addColumn('deleted_at', 'timestamptz')
    .addPrimaryKeyConstraint('pk_rooms', ['id'])
    .addForeignKeyConstraint('fk_rooms_hotel', ['hotel_id'], 'hotels', ['id'])
    // A room without a capacity is a data error, never "no limit" (BKG-INV-002).
    .addCheckConstraint('ck_rooms_capacity', sql`capacity >= 1`)
    .addCheckConstraint('ck_rooms_area', sql`area > 0`)
    .addCheckConstraint('ck_rooms_price', sql`price_per_night > 0`)
    .addCheckConstraint('ck_rooms_rooms_count', sql`rooms_count >= 1`)
    .execute();
  await db.schema.createIndex('ix_rooms_hotel_id').on('rooms').column('hotel_id').execute();

  await db.schema
    .createTable('photos')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('hotel_id', 'uuid')
    .addColumn('room_id', 'uuid')
    .addColumn('position', 'integer')
    .addColumn('content_type', 'text', column => column.notNull())
    .addColumn('created_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint('pk_photos', ['id'])
    .addForeignKeyConstraint('fk_photos_hotel', ['hotel_id'], 'hotels', ['id'])
    .addForeignKeyConstraint('fk_photos_room', ['room_id'], 'rooms', ['id'])
    .addCheckConstraint('ck_photos_owner', sql`NOT (hotel_id IS NOT NULL AND room_id IS NOT NULL)`)
    .execute();
  // The order of the photos is rewritten in one save: checked at commit, not row by row (BKG-RES-003).
  await sql`
    ALTER TABLE photos ADD CONSTRAINT uq_photos_hotel_position
    UNIQUE (hotel_id, position) DEFERRABLE INITIALLY DEFERRED
  `.execute(db);
  await sql`
    ALTER TABLE photos ADD CONSTRAINT uq_photos_room_position
    UNIQUE (room_id, position) DEFERRABLE INITIALLY DEFERRED
  `.execute(db);

  await db.schema
    .createTable('photo_renditions')
    .addColumn('photo_id', 'uuid', column => column.notNull())
    .addColumn('size', 'text', column => column.notNull())
    .addColumn('file_key', 'text', column => column.notNull())
    .addColumn('bytes', 'integer', column => column.notNull())
    .addPrimaryKeyConstraint('pk_photo_renditions', ['photo_id', 'size'])
    .addForeignKeyConstraint('fk_photo_renditions_photo', ['photo_id'], 'photos', ['id'], fk =>
      fk.onDelete('cascade')
    )
    .addCheckConstraint('ck_photo_renditions_size', sql`size IN ('small', 'medium', 'large')`)
    .execute();

  // The user's own photo (DEF-ACC-11): a photo row without a hotel and a room.
  await db.schema.alterTable('users').addColumn('photo_id', 'uuid').execute();
  await db.schema
    .alterTable('users')
    .addForeignKeyConstraint('fk_users_photo', ['photo_id'], 'photos', ['id'])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('users').dropConstraint('fk_users_photo').execute();
  await db.schema.alterTable('users').dropColumn('photo_id').execute();
  await db.schema.dropTable('photo_renditions').execute();
  await db.schema.dropTable('photos').execute();
  await db.schema.dropTable('rooms').execute();
  await db.schema.dropTable('hotel_receptionists').execute();
  await db.schema.dropTable('hotels').execute();
}
