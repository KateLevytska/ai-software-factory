// Ids of the schema are uuids; a path names one as text, and a text that is none names nothing.
import { Type } from '@sinclair/typebox';

/** The plain form of an id, the only one PostgreSQL reads (ajv's `uuid` format also admits `urn:uuid:…`). */
export const UUID_PATTERN =
  '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';

const UUID = new RegExp(UUID_PATTERN);

/** An id in a path or a list that is no uuid names nothing (404 or a 422 at its field by the service), so a schema bounds only its length. */
const MAX_ID_LENGTH = 64;
export const IdText = Type.String({ minLength: 1, maxLength: MAX_ID_LENGTH });

/** Whether the text can be the id of a row: PostgreSQL refuses any other as a `uuid` (22P02). */
export const isUuid = (value: string): boolean => UUID.test(value);
