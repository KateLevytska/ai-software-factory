// The fields of a stay in requests and responses (BKG-INV-003): searching and booking read the
// same dates and party, so both schemas spread these (BE-CQ-05, BE-CQ-15).
import { Type } from '@sinclair/typebox';

export const STAY_FIELDS = {
  checkIn: Type.String({ format: 'date' }),
  checkOut: Type.String({ format: 'date' }),
  guests: Type.Integer({ minimum: 1 }),
};
