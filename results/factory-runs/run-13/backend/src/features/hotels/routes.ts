import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HotelParams } from '../../core/hotel-schema.ts';
import { RoomOfferPage } from '../../core/offer-schema.ts';
import {
  DestinationPage,
  DestinationQuery,
  FreeRoomsQuery,
  HotelCardPage,
  HotelDetails,
  HotelSearchQuery,
  PopularHotelList,
  PopularQuery,
} from './schemas.ts';
import {
  getHotelDetails,
  listDestinations,
  listPopularHotels,
  searchFreeRooms,
  searchHotels,
} from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum HotelRoute {
  List = '/hotels',
  Popular = '/hotels/popular',
  Destinations = '/destinations',
  Item = '/hotels/:hotelId',
  Rooms = '/hotels/:hotelId/rooms',
}

export async function registerHotelRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.get(
    HotelRoute.List,
    {
      schema: {
        querystring: HotelSearchQuery,
        response: { 200: HotelCardPage, 422: Problem },
      },
    },
    async request => searchHotels(app.deps, request.query)
  );

  api.get(
    HotelRoute.Popular,
    {
      schema: {
        querystring: PopularQuery,
        response: { 200: PopularHotelList, 422: Problem },
      },
    },
    async request => listPopularHotels(app.deps, request.query)
  );

  api.get(
    HotelRoute.Destinations,
    {
      schema: {
        querystring: DestinationQuery,
        response: { 200: DestinationPage, 422: Problem },
      },
    },
    async request => listDestinations(app.deps, request.query)
  );

  api.get(
    HotelRoute.Item,
    {
      schema: {
        params: HotelParams,
        response: { 200: HotelDetails, 404: Problem },
      },
    },
    async request => getHotelDetails(app.deps, request.params.hotelId)
  );

  api.get(
    HotelRoute.Rooms,
    {
      schema: {
        params: HotelParams,
        querystring: FreeRoomsQuery,
        response: { 200: RoomOfferPage, 404: Problem, 422: Problem },
      },
    },
    async request => searchFreeRooms(app.deps, request.params.hotelId, request.query)
  );
}
