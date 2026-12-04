// The rows of a hotel's rooms, as every feature that lists them reads them (BKG-RES-003).
import type { Expression, ExpressionBuilder, Selectable, SqlBool } from 'kysely';
import type { Executor } from './db.ts';
import type { Database } from './db-schema.ts';

/** How many rooms the condition holds for. */
export async function countRooms(
  db: Executor,
  condition: (eb: ExpressionBuilder<Database, 'rooms'>) => Expression<SqlBool>
): Promise<number> {
  const row = await db
    .selectFrom('rooms')
    .select(eb => eb.fn.countAll<number>().as('total'))
    .where(condition)
    .executeTakeFirstOrThrow();
  return Number(row.total);
}

/**
 * The room that is not deleted, locked `FOR SHARE` until the transaction ends: a change of its capacity
 * waits for the booking and the booking for the change (BKG-INV-002), and a deletion of it, which takes
 * the room `FOR UPDATE`, is seen (BKG-RES-003).
 */
export function lockBookableRoom(
  db: Executor,
  roomId: string
): Promise<Selectable<Database['rooms']> | undefined> {
  return db
    .selectFrom('rooms')
    .selectAll()
    .where('id', '=', roomId)
    .where('deleted_at', 'is', null)
    .forShare()
    .executeTakeFirst();
}

export const NO_SUCH_ROOM = 'There is no such room.';
