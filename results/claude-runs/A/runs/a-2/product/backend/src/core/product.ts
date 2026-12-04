import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { backendRoot } from './config.ts';

/** The product's variables (product.variables.yaml at the repository root). */
export interface ProductConfig {
  identity: { name: string; locale: string; currency: string; currencySymbol: string };
  domain: {
    staff: { hotelsPerReceptionist: number };
    stay: { changeWindowHours: number; windowDays: number; maxNights: number; maxGuestsPerRoom: number };
    pages: { hotels: number; bookings: number };
    home: { popularHotels: number };
    notifications: { pollSeconds: number };
  };
  fields: {
    ratingMin: number;
    ratingMax: number;
    reviewCommentMax: number;
    rejectionReasonMax: number;
    nameMax: number;
    phonePattern: string;
  };
  accounts: {
    confirmationCodeDigits: number;
    confirmationCodeTtlMinutes: number;
    confirmationCodeMaxAttempts: number;
    password: { minLength: number; maxLength: number };
    sessionTtlDays: number;
    photoMaxBytes: number;
  };
  catalog: {
    amenities: CatalogItem[];
    roomCategories: CatalogItem[];
  };
}

export interface CatalogItem {
  code: string;
  label: string;
}

const file = process.env.PRODUCT_VARIABLES_FILE ?? path.resolve(backendRoot, '../product.variables.yaml');

export const PRODUCT_CONFIG: ProductConfig = Object.freeze(parse(readFileSync(file, 'utf8')) as ProductConfig);

/** The part of the product's variables the frontend needs. */
export function publicConfig() {
  const { identity, domain, fields, accounts, catalog } = PRODUCT_CONFIG;
  return {
    identity,
    domain,
    fields,
    catalog,
    accounts: {
      confirmationCodeDigits: accounts.confirmationCodeDigits,
      password: accounts.password,
      photoMaxBytes: accounts.photoMaxBytes,
    },
  };
}
