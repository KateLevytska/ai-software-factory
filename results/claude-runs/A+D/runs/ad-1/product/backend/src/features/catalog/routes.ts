// HTTP of the public catalog: no session needed, nothing changes (BKG-HOME-001, BKG-RES-001/002).
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { IdParams } from '../../core/validation.ts';
import {
  Destinations,
  HotelDetails,
  HotelPage,
  HotelsQuery,
  PopularHotels,
  PopularQuery,
  RoomOffers,
  RoomOffersQuery,
} from './schemas.ts';
import {
  listDestinations,
  listHotels,
  listPopular,
  readHotel,
  searchRoomOffers,
} from './service.ts';

enum CatalogRoute {
  DestinationList = '/destinations',
  Popular = '/popular-hotels',
  Hotels = '/hotels',
  Hotel = '/hotels/:id',
  Offers = '/hotels/:id/room-offers',
}

const CATALOG = { tags: ['catalog'] };

export async function registerCatalogRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.get(
    CatalogRoute.DestinationList,
    { schema: { ...CATALOG, response: { 200: Destinations } } },
    async () => listDestinations(app.deps)
  );
  api.get(
    CatalogRoute.Popular,
    {
      schema: {
        ...CATALOG,
        querystring: PopularQuery,
        response: { 200: PopularHotels, 422: Problem },
      },
    },
    async request => ({ items: await listPopular(app.deps, request.query.limit) })
  );
  api.get(
    CatalogRoute.Hotels,
    {
      schema: { ...CATALOG, querystring: HotelsQuery, response: { 200: HotelPage, 422: Problem } },
    },
    async request => listHotels(app.deps, request.query)
  );
  api.get(
    CatalogRoute.Hotel,
    {
      schema: {
        ...CATALOG,
        params: IdParams,
        response: { 200: HotelDetails, 404: Problem, 422: Problem },
      },
    },
    async request => readHotel(app.deps, request.params.id)
  );
  api.get(
    CatalogRoute.Offers,
    {
      schema: {
        ...CATALOG,
        params: IdParams,
        querystring: RoomOffersQuery,
        response: { 200: RoomOffers, 404: Problem, 422: Problem },
      },
    },
    async request => searchRoomOffers(app.deps, request.params.id, request.query)
  );
}
