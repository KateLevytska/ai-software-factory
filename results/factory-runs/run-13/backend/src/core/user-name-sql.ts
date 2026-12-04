// The full name of a `users` row as one text, for the lists that search or sort by name (the
// admin's receptionists and staff): a person not yet named has none.
import { sql } from 'kysely';

export const FULL_NAME_SQL = sql<string>`concat_ws(' ', users.first_name, users.last_name)`;
