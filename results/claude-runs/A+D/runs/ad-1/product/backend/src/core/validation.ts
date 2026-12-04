// The request schemas of the product's shared fields, each built once from PRODUCT_CONFIG
// (BKG-AUTH-002, BKG-AUTH-003, DEF-ACC-06, DEF-ACC-10, DEF-FLD-07, DEF-FLD-08): every operation
// that takes one of them imports it, so the API answers 422 at the field whoever calls it.
import {
  Type,
  type Static,
  type TArray,
  type TInteger,
  type TNull,
  type TUnion,
  type TObject,
  type TSchema,
} from '@sinclair/typebox';
import { PRODUCT_CONFIG } from './product.config.ts';

const { accounts, fields, identity, domain } = PRODUCT_CONFIG;

/** Characters that have a meaning inside a regular expression's character class. */
const CLASS_SYNTAX = /[\\\]^[-]/g;
const escapeForClass = (characters: string): string => characters.replace(CLASS_SYNTAX, '\\$&');

const specials = escapeForClass(accounts.password.specialCharacters.join(''));

/** BKG-AUTH-003: the four kinds of character, only these characters, its length. */
const PASSWORD_PATTERN =
  `^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[${specials}])` +
  `[A-Za-z\\d${specials}]{${accounts.password.minLength},${accounts.password.maxLength}}$`;

const nameLetters = accounts.personName.letters;
const nameSeparators = escapeForClass(accounts.personName.separators);
/** DEF-ACC-06: letters, words joined by one apostrophe, hyphen or space. */
const PERSON_NAME_PATTERN = `^[${nameLetters}]+(?:[${nameSeparators}][${nameLetters}]+)*$`;

/** DEF-ACC-10: the phone format of the product's locale. */
const PHONE_PATTERN = accounts.phonePatterns[identity.locale];

/** DEF-FLD-08: a calendar date. */
const DATE_PATTERN = '^\\d{4}-\\d{2}-\\d{2}$';
/** A trimmed text with at least one character that is not a space (DEF-FLD-07). */
const NOT_BLANK_PATTERN = '^\\S(?:.*\\S)?$';

/** A value or null. */
export function allowNull<Schema extends TSchema>(schema: Schema): TUnion<[Schema, TNull]> {
  return Type.Union([schema, Type.Null()]);
}

/** A text that may be absent. */
export const OptionalText = allowNull(Type.String());

/** The password rule as an expression, for what checks a password outside a request (the setup). */
export const PASSWORD_RULE = new RegExp(PASSWORD_PATTERN, 'u');

export const Email = Type.String({
  pattern: accounts.email.pattern,
  maxLength: accounts.email.maxLength,
  description: 'An e-mail address (BKG-AUTH-002).',
});

export const Password = Type.String({
  pattern: PASSWORD_PATTERN,
  description: 'A password that meets the password rule (BKG-AUTH-003).',
});

/** A password typed to sign in or to prove it is you: compared, never judged (BKG-AUTH-003). */
export const PasswordAttempt = Type.String({
  minLength: 1,
  maxLength: fields.shortTextMaxLength,
});

export const PersonName = Type.String({
  pattern: PERSON_NAME_PATTERN,
  minLength: accounts.personName.minLength,
  maxLength: accounts.personName.maxLength,
});

export const Phone = Type.String({ pattern: PHONE_PATTERN });

export const IsoDate = Type.String({ pattern: DATE_PATTERN, description: 'YYYY-MM-DD' });

export const Uuid = Type.String({ format: 'uuid' });

export const ShortText = Type.String({
  pattern: NOT_BLANK_PATTERN,
  maxLength: fields.shortTextMaxLength,
});

export const LongText = Type.String({ maxLength: fields.longTextMaxLength });

/** A long text that must say something: a rejection's reason (BKG-DESK-001). */
export const RequiredLongText = Type.String({
  pattern: NOT_BLANK_PATTERN,
  maxLength: fields.longTextMaxLength,
});

/** A one-time code of DEF-ACC-07. */
export const Code = Type.String({
  pattern: `^\\d{${accounts.confirmationCodeDigits}}$`,
});

/** A money amount as a decimal string (BE-DATA-06). */
export const Money = Type.String({ pattern: '^\\d{1,10}(\\.\\d{1,2})?$' });

export const IdParams = Type.Object({ id: Uuid });
export type IdParams = Static<typeof IdParams>;

/** A page of a list: `{ items, total, page, size }`, pages numbered from 0. */
export function createPageSchema<Item extends TSchema>(
  item: Item
): TObject<{ items: TArray<Item>; total: TInteger; page: TInteger; size: TInteger }> {
  return Type.Object({
    items: Type.Array(item),
    total: Type.Integer({ minimum: 0 }),
    page: Type.Integer({ minimum: 0 }),
    size: Type.Integer({ minimum: 1 }),
  });
}

/** A photo's bytes as a request body; its type is read from the bytes (DEF-IMG-01, DEF-ACC-11). */
export const PhotoBody = Type.Unknown({ description: 'image/jpeg, image/png or image/webp' });

/** A party size the product takes (BKG-INV-002 caps it by the room). */
export const Guests = Type.Integer({
  minimum: domain.stay.guestsMin,
  maximum: domain.stay.guestsMax,
});

/** A room for a stay and a party: what a booking and its change name (BKG-LC-002). */
export const StayInput = Type.Object({
  roomId: Uuid,
  checkIn: IsoDate,
  checkOut: IsoDate,
  guests: Guests,
});
export type StayInput = Static<typeof StayInput>;

/** The largest page a list answers (BE-API-05). */
const LARGEST_PAGE = 50;

/** A list's page number (from 0) and its size, the default the product's for that list. */
export function createPagingQuery(defaultSize: number): {
  page: TInteger;
  size: TInteger;
} {
  return {
    page: Type.Integer({ minimum: 0, default: 0 }),
    size: Type.Integer({ minimum: 1, maximum: LARGEST_PAGE, default: defaultSize }),
  };
}
