import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare } from './api-contract.mjs';

const contract = {
  paths: {
    '/bookings': {
      post: { requestBody: {}, responses: { 201: {}, 409: {}, 422: {} } },
      get: { responses: { 200: {} } },
    },
    '/rooms/availability': {
      get: {
        parameters: [
          { in: 'query', name: 'checkIn', required: true },
          { in: 'query', name: 'guests', required: true },
        ],
        responses: { 200: {}, 422: {} },
      },
    },
    '/bookings/{id}': {
      delete: {
        parameters: [{ $ref: '#/components/parameters/Id' }],
        responses: { 204: {}, 404: {} },
      },
    },
  },
  components: { parameters: { Id: { in: 'path', name: 'id', required: true } } },
};

const app = {
  paths: {
    '/bookings': { post: { requestBody: {}, responses: { 201: {}, 409: {}, 400: {} } } },
    '/rooms/availability': {
      get: {
        parameters: [{ in: 'query', name: 'checkIn', required: true }],
        responses: { 200: {}, 422: {} },
      },
    },
    '/bookings/{bookingId}': {
      delete: {
        parameters: [{ in: 'path', name: 'bookingId', required: true }],
        responses: { 204: {}, 500: {} },
      },
    },
    '/debug': { get: { responses: { 200: {} } } },
  },
};

test('the generated OpenAPI is compared operation by operation with the contract', () => {
  const { failures, pending } = compare(contract, app);
  assert.deepEqual(failures, [
    'DELETE /bookings/{}: error codes [404] of the contract are not declared in schema.response',
    'DELETE /bookings/{}: error codes [500] are not in the contract',
    'GET /debug: not in the contract (undocumented endpoint)',
    'GET /rooms/availability: parameters differ (missing query guests required; unexpected -)',
    'POST /bookings: error codes [422] of the contract are not declared in schema.response',
  ]);
  assert.deepEqual(pending, ['GET /bookings']);
  assert.ok(
    compare(contract, app, { requireAll: true }).failures.includes(
      'GET /bookings: in the contract but not implemented'
    )
  );
});
