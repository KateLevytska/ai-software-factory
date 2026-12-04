import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { AccountRole, AccountStatus, createTestUser, type Made } from './accounts.ts';
import { buildBearer, buildOptionalBearer, hasStatus, HttpStatus } from './http.ts';
import type { PhotoPaths } from './photos.ts';
import { PRODUCT_CONFIG } from './product.ts';

const NAME_SUFFIX_LENGTH = 8;
const SAMPLE_CAPACITY = 2;
const SAMPLE_AREA_M2 = 25;
const SAMPLE_PRICE = 1500.5;

export enum RoomCategory {
  Single = 'SINGLE',
  Double = 'DOUBLE',
  Suite = 'SUITE',
}

/** What a test registers for the cleanup of the hotels it made (the `desk` fixture). */
export interface HotelsMade {
  hotelIds: string[];
  mapLinks: string[];
}

/** An admin made by test support, with the `made` of the test and the hotels the test saves. */
export interface HotelDesk {
  token: string;
  made: Made;
  hotels: HotelsMade;
}

/** The body of POST /admin/hotels and PUT /admin/hotels/{id} (contract `HotelSave`). */
export interface HotelSave {
  name: string;
  city: string;
  country: string;
  stars: number;
  description: string;
  amenities: string[];
  timeZone: string;
  checkInTime: string;
  mapLink: string;
  receptionistIds: string[];
  photoIds: string[];
}

export interface RoomSave {
  name: string;
  category: string;
  roomsCount: number;
  capacity: number;
  area: number;
  features: string[];
  description: string;
  pricePerNight: number;
  photoIds: string[];
}

export interface Photo {
  id: string;
  small: string;
  medium: string;
  large: string;
}

export interface AdminRoom {
  id: string;
  hotelId: string;
  name: string;
  category: string;
  roomsCount: number;
  capacity: number;
  area: number;
  features: string[];
  description: string;
  pricePerNight: { amount: number; currency: string };
  photos: Photo[];
}

/** A receptionist as the admin's lists show them (contract `Receptionist`). */
export interface ReceptionistView {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  hotelIds: string[];
}

/** What the admin's hotel operations answer with (contract `AdminHotel`). */
export interface AdminHotel {
  id: string;
  name: string;
  city: string;
  country: string;
  stars: number;
  description: string;
  amenities: string[];
  timeZone: string;
  checkInTime: string;
  mapLink: string;
  location: { latitude: number; longitude: number };
  receptionists: ReceptionistView[];
  photos: PhotoPaths[];
}

/** A row of the admin's list of hotels (contract `AdminHotelRow`). */
export interface AdminHotelRow {
  id: string;
  name: string;
  city: string;
  country: string;
  stars: number;
  roomsCount: number;
  photo?: PhotoPaths;
}

/** A page of a list: the shared shape of every list of the admin. */
export interface ListPage<Item> {
  items: Item[];
  total: number;
  page: number;
  size: number;
}

export type AdminRoomPage = ListPage<AdminRoom>;

const WEB_PROTOCOL = 'https:';
const GOOGLE_MAPS_HOST = 'www.google.com';
const SHORT_LINK_HOST = 'maps.app.goo.gl';
const SHORT_ID_LENGTH = 8;
const DEFAULT_STARS = 3;
const DEFAULT_LATITUDE = 49.84;
const DEFAULT_LONGITUDE = 24.03;
const ONLY_RECEPTIONIST_LIMIT = 1;

/** A name of the test mark every sweep reads (`QA …`), new each time: the prefix a test filters its own hotels by. */
export function buildHotelPrefix(): string {
  return `QA ${randomUUID()}`;
}

const LETTER_TOKEN_LENGTH = 12;
const HEX_BASE = 16;
const FIRST_LETTER_CODE = 97;

/** A new token of letters only (a person's last name takes no digit): what a test finds its own receptionists by. */
export function buildLetterToken(): string {
  return Array.from(randomUUID().replaceAll('-', ''), digit =>
    String.fromCharCode(FIRST_LETTER_CODE + Number.parseInt(digit, HEX_BASE))
  )
    .join('')
    .slice(0, LETTER_TOKEN_LENGTH);
}

/** A web address of a host and a path (the data of a link under test, not the address of the product). */
export function buildWebAddress(host: string, path: string): string {
  return `${WEB_PROTOCOL}//${host}${path}`;
}

/** A Google Maps link of the long form with the coordinates in it. */
export function buildMapLink(latitude: number, longitude: number): string {
  return buildWebAddress(GOOGLE_MAPS_HOST, `/maps/@${latitude},${longitude},15z`);
}

/** A short Google Maps link nobody registered: it leads nowhere until test support says where. */
export function buildShortMapLink(): string {
  return buildWebAddress(SHORT_LINK_HOST, `/QA${randomUUID().slice(0, SHORT_ID_LENGTH)}`);
}

/** A valid body of a hotel with a new name of the test mark; `overrides` change what a test is about. */
export function buildHotelSave(overrides: Partial<HotelSave> = {}): HotelSave {
  return {
    name: buildHotelPrefix(),
    city: 'Lviv',
    country: 'Ukraine',
    stars: DEFAULT_STARS,
    description: 'QA hotel',
    amenities: ['wifi'],
    timeZone: 'Europe/Berlin',
    checkInTime: PRODUCT_CONFIG.domain.stay.checkInTime,
    mapLink: buildMapLink(DEFAULT_LATITUDE, DEFAULT_LONGITUDE),
    receptionistIds: [],
    photoIds: [],
    ...overrides,
  };
}

/** The first features of the product's closed list, so that a body names values the server accepts. */
function listSampleFeatures(): string[] {
  return PRODUCT_CONFIG.domain.roomFeatures.slice(0, SAMPLE_CAPACITY);
}

/** A name that carries the mark test support sweeps ("QA ") and is unique to the test. */
function buildQaName(label: string): string {
  return `QA ${label} ${randomUUID().slice(0, NAME_SUFFIX_LENGTH)}`;
}

/** A valid body of a new room; `overrides` change one part. */
export function buildRoomSave(overrides: Partial<RoomSave> = {}): RoomSave {
  return {
    name: buildQaName('room'),
    category: RoomCategory.Double,
    roomsCount: 1,
    capacity: SAMPLE_CAPACITY,
    area: SAMPLE_AREA_M2,
    features: listSampleFeatures(),
    description: 'A room made by a test',
    pricePerNight: SAMPLE_PRICE,
    photoIds: [],
    ...overrides,
  };
}

/** How many hotels one receptionist may serve (`domain.staff.hotelsPerReceptionist`): `one` is 1; another value has no number here, so the test fails loudly. */
export function readHotelsPerReceptionist(): number {
  if (PRODUCT_CONFIG.domain.staff.hotelsPerReceptionist === 'one') return ONLY_RECEPTIONIST_LIMIT;
  throw new Error('domain.staff.hotelsPerReceptionist is not `one`: the tests need its number');
}

const buildAuthHeaders = (token?: string): Record<string, string> =>
  token ? buildBearer(token) : {};

/** POST /admin/hotels with any body, answered as it is; no token sends no session. */
export async function sendHotelCreate(
  api: APIRequestContext,
  token: string | undefined,
  data: object
): Promise<APIResponse> {
  return api.post('admin/hotels', { headers: buildAuthHeaders(token), data });
}

/** Registers a hotel an answer (201) carried for the cleanup and returns it. */
export async function readSavedHotel(
  response: APIResponse,
  hotels: HotelsMade
): Promise<AdminHotel> {
  const hotel = (await response.json()) as AdminHotel;
  hotels.hotelIds.push(hotel.id);
  return hotel;
}

/** Adds a hotel as the admin does, checks it was saved (201) and registers it for the cleanup. */
export async function createHotel(
  api: APIRequestContext,
  desk: HotelDesk,
  overrides: Partial<HotelSave> = {}
): Promise<AdminHotel> {
  const response = await sendHotelCreate(api, desk.token, buildHotelSave(overrides));
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(`POST /admin/hotels answered ${response.status()}: ${await response.text()}`);
  return readSavedHotel(response, desk.hotels);
}

/** GET /admin/hotels/{id}, answered as it is; no token sends no session. */
export async function sendHotelRead(
  api: APIRequestContext,
  token: string | undefined,
  hotelId: string
): Promise<APIResponse> {
  return api.get(`admin/hotels/${hotelId}`, { headers: buildAuthHeaders(token) });
}

/** GET /admin/hotels/{id}, checks it was answered 200 and returns the hotel. */
export async function readHotel(
  api: APIRequestContext,
  token: string,
  hotelId: string
): Promise<AdminHotel> {
  const response = await sendHotelRead(api, token, hotelId);
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(`GET /admin/hotels/${hotelId} answered ${response.status()}`);
  return (await response.json()) as AdminHotel;
}

/** PUT /admin/hotels/{id} with any body, answered as it is; no token sends no session. */
export async function sendHotelUpdate(
  api: APIRequestContext,
  target: { token: string | undefined; hotelId: string },
  data: object
): Promise<APIResponse> {
  return api.put(`admin/hotels/${target.hotelId}`, {
    headers: buildAuthHeaders(target.token),
    data,
  });
}

/** GET /admin/hotels with a query, answered as it is; no token sends no session. */
export async function sendHotelList(
  api: APIRequestContext,
  token: string | undefined,
  query: Record<string, string | number> = {}
): Promise<APIResponse> {
  return api.get('admin/hotels', { headers: buildAuthHeaders(token), params: query });
}

/** The page a list answered with (its status is asserted by the test that asked). */
export async function readListPage<Item>(response: APIResponse): Promise<ListPage<Item>> {
  return (await response.json()) as ListPage<Item>;
}

/** A page of the list of hotels, checked 200. */
async function readHotelList(
  api: APIRequestContext,
  token: string,
  query: Record<string, string | number> = {}
): Promise<ListPage<AdminHotelRow>> {
  const response = await sendHotelList(api, token, query);
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(`GET /admin/hotels answered ${response.status()}: ${await response.text()}`);
  return (await response.json()) as ListPage<AdminHotelRow>;
}

/** How many hotels have the name (or the start of it) in the admin's list: what a refused save must leave at 0. */
export async function countHotelsNamed(
  api: APIRequestContext,
  token: string,
  name: string
): Promise<number> {
  return (await readHotelList(api, token, { query: name })).total;
}

/** GET /admin/receptionists with a query, answered as it is; no token sends no session. */
export async function sendReceptionistList(
  api: APIRequestContext,
  token: string | undefined,
  query: Record<string, string | number> = {}
): Promise<APIResponse> {
  return api.get('admin/receptionists', { headers: buildAuthHeaders(token), params: query });
}

/** A page of the active receptionists, checked 200. */
async function readReceptionistList(
  api: APIRequestContext,
  token: string,
  query: Record<string, string | number> = {}
): Promise<ListPage<ReceptionistView>> {
  const response = await sendReceptionistList(api, token, query);
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(
      `GET /admin/receptionists answered ${response.status()}: ${await response.text()}`
    );
  return (await response.json()) as ListPage<ReceptionistView>;
}

/** POST /test/map-links with any body, answered as it is. */
export async function sendMapLinkRegistration(
  api: APIRequestContext,
  data: object
): Promise<APIResponse> {
  return api.post('test/map-links', { data });
}

/** Says where a short link leads, checks it was registered (204) and registers it for the cleanup. */
export async function registerMapLink(
  api: APIRequestContext,
  desk: HotelDesk,
  target: string
): Promise<string> {
  const link = buildShortMapLink();
  const response = await sendMapLinkRegistration(api, { link, target });
  if (!hasStatus(response, HttpStatus.NoContent))
    throw new Error(`POST /test/map-links answered ${response.status()}`);
  desk.hotels.mapLinks.push(link);
  return link;
}

/** A new receptionist (test support, cleaned up with `made`); ACTIVE unless `status` says another. */
export async function createReceptionist(
  api: APIRequestContext,
  desk: HotelDesk,
  options: { status?: AccountStatus; firstName?: string; lastName?: string } = {}
): Promise<{ id: string; email: string }> {
  const user = await createTestUser(api, desk.made, {
    role: AccountRole.Receptionist,
    status: AccountStatus.Active,
    ...options,
  });
  return { id: user.id, email: user.email };
}

/** The hotels a receptionist serves now, read from the admin's list of receptionists by their e-mail. */
export async function readServedHotelIds(
  api: APIRequestContext,
  desk: HotelDesk,
  email: string
): Promise<string[]> {
  const page = await readReceptionistList(api, desk.token, { query: email });
  return page.items.find(item => item.email === email)?.hotelIds ?? [];
}

/** The ids of the items of a page, in the order the page lists them. */
export function listIds(items: { id: string }[]): string[] {
  return items.map(item => item.id);
}

/** Who sends a request: the API and the access token of the caller (none sends no session). */
export interface Caller {
  api: APIRequestContext;
  token?: string;
}

/** Adds a hotel as the admin does and registers it in the test's `made` (its cleanup removes the hotel). */
export async function createOwnedHotel(
  admin: Caller,
  made: Made,
  overrides: Partial<HotelSave> = {}
): Promise<AdminHotel> {
  const desk: HotelDesk = {
    token: admin.token ?? '',
    made,
    hotels: { hotelIds: made.hotelIds, mapLinks: [] },
  };
  return createHotel(admin.api, desk, overrides);
}

/** POST /admin/hotels/{hotelId}/rooms with any body, answered as it is. */
export async function sendRoomCreate(
  caller: Caller,
  hotelId: string,
  data: unknown
): Promise<APIResponse> {
  return caller.api.post(`admin/hotels/${hotelId}/rooms`, {
    headers: buildOptionalBearer(caller.token),
    data,
  });
}

/** GET /admin/rooms/{roomId}, answered as it is. */
export async function sendRoomRead(caller: Caller, roomId: string): Promise<APIResponse> {
  return caller.api.get(`admin/rooms/${roomId}`, { headers: buildOptionalBearer(caller.token) });
}

/** PUT /admin/rooms/{roomId} with any body, answered as it is. */
export async function sendRoomUpdate(
  caller: Caller,
  roomId: string,
  data: unknown
): Promise<APIResponse> {
  return caller.api.put(`admin/rooms/${roomId}`, {
    headers: buildOptionalBearer(caller.token),
    data,
  });
}

/** GET /admin/hotels/{hotelId}/rooms with an optional query, answered as it is. */
export async function sendRoomList(
  caller: Caller,
  hotelId: string,
  query: Record<string, string | number> = {}
): Promise<APIResponse> {
  return caller.api.get(`admin/hotels/${hotelId}/rooms`, {
    headers: buildOptionalBearer(caller.token),
    params: query,
  });
}

/** Adds a room as the admin does, checks it was added (201) and returns it. */
export async function createRoom(
  admin: Caller,
  hotelId: string,
  overrides: Partial<RoomSave> = {}
): Promise<AdminRoom> {
  const response = await sendRoomCreate(admin, hotelId, buildRoomSave(overrides));
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(
      `POST /admin/hotels/{id}/rooms answered ${response.status()}: ${await response.text()}`
    );
  return (await response.json()) as AdminRoom;
}

/** The hotel's rooms as the admin reads them: asserts the answer is 200 and returns the page. */
export async function expectRoomList(
  admin: Caller,
  hotelId: string,
  query: Record<string, string | number> = {}
): Promise<AdminRoomPage> {
  const response = await sendRoomList(admin, hotelId, query);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return (await response.json()) as AdminRoomPage;
}

/** Whether a problem blames the field, or an item or a part of it (`features`, `features.0`, `features[0]`). */
export function hasFieldProblem(problem: { errors?: { field: string }[] }, field: string): boolean {
  return (problem.errors ?? []).some(
    error =>
      error.field === field ||
      error.field.startsWith(`${field}.`) ||
      error.field.startsWith(`${field}[`)
  );
}

export interface RoomIds {
  hotelId: string;
  roomId: string;
}

/** One of the four operations of the admin's rooms: what it is called and how a caller sends it. */
export interface RoomRequest {
  label: string;
  writes: boolean;
  send: (caller: Caller, ids: RoomIds, body: unknown) => Promise<APIResponse>;
}

export const ROOM_REQUESTS: RoomRequest[] = [
  {
    label: 'listing the rooms',
    writes: false,
    send: (caller, ids) => sendRoomList(caller, ids.hotelId),
  },
  {
    label: 'adding a room',
    writes: true,
    send: (caller, ids, body) => sendRoomCreate(caller, ids.hotelId, body),
  },
  {
    label: 'reading a room',
    writes: false,
    send: (caller, ids) => sendRoomRead(caller, ids.roomId),
  },
  {
    label: 'saving a room',
    writes: true,
    send: (caller, ids, body) => sendRoomUpdate(caller, ids.roomId, body),
  },
];

/** What the admin's two reads show now: the hotel's list and the room itself; a refused write leaves it as it was. */
export async function readRoomsSnapshot(
  admin: Caller,
  ids: RoomIds
): Promise<{ list: AdminRoomPage; room: AdminRoom }> {
  const list = await expectRoomList(admin, ids.hotelId);
  return { list, room: await readRoom(admin, ids.roomId) };
}

/** The room as the admin reads it: asserts the answer is 200 and returns the room. */
export async function readRoom(admin: Caller, roomId: string): Promise<AdminRoom> {
  const response = await sendRoomRead(admin, roomId);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return (await response.json()) as AdminRoom;
}

/** The ids of the hotel's rooms as the admin reads them (200), in the order the API lists them. */
export async function expectRoomListIds(admin: Caller, hotelId: string): Promise<string[]> {
  return listIds((await expectRoomList(admin, hotelId)).items);
}
