import { describe, it, expect } from 'vitest';
import { buildExample, openApiGroups, describeSchemaType } from './open-api-groups.util';
import { buildRequestPath } from './build-request-path.util';

const doc = {
  openapi: '3.1.0',
  security: [{ session: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Health',
        security: [],
        responses: { '200': { description: 'OK' } },
      },
    },
    '/rooms/{roomId}/bookings': {
      parameters: [{ name: 'roomId', in: 'path', schema: { type: 'integer' } }],
      post: {
        tags: ['Bookings'],
        summary: 'Book a room',
        parameters: [{ name: 'dryRun', in: 'query', schema: { type: 'boolean' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/NewBooking' } } },
        },
        responses: {
          '201': { description: 'Booked' },
          '409': { $ref: '#/components/responses/Conflict' },
        },
      },
    },
  },
  components: {
    schemas: {
      NewBooking: {
        type: 'object',
        properties: {
          checkIn: { type: 'string', format: 'date' },
          guests: { type: 'integer', minimum: 1 },
          kind: { enum: ['standard', 'suite'] },
        },
      },
    },
    responses: { Conflict: { description: 'The room is taken (BKG-INV-001)' } },
  },
};

describe('openApiGroups', () => {
  it('groups operations by tag with parameters, an example body and responses', () => {
    const groups = openApiGroups(doc);
    expect(groups.map(group => group.tag)).toEqual(['System', 'Bookings']);
    const [health] = groups[0]!.operations;
    expect(health!.secured).toBe(false);
    const book = groups[1]!.operations[0]!;
    expect(book.id).toBe('POST /rooms/{roomId}/bookings');
    expect(book.secured).toBe(true);
    expect(
      book.parameters.map(parameter => `${parameter.in}:${parameter.name}:${parameter.required}`)
    ).toEqual(['path:roomId:true', 'query:dryRun:false']);
    expect(JSON.parse(book.body!.example)).toEqual({
      checkIn: '2026-12-01',
      guests: 1,
      kind: 'standard',
    });
    expect(book.responses).toEqual([
      { code: '201', description: 'Booked', schema: null },
      { code: '409', description: 'The room is taken (BKG-INV-001)', schema: null },
    ]);
    expect(book.body?.schema).toBe('NewBooking');
    expect(book.parameters[0]?.meta).toBe('path · integer · required');
  });

  it('reads types and examples like people would', () => {
    expect(
      describeSchemaType(doc, { type: 'array', items: { type: 'string', format: 'date' } })
    ).toBe('array of string (date)');
    expect(describeSchemaType(doc, { enum: ['a', 'b'] })).toBe('one of a | b');
    expect(buildExample(doc, { type: 'string', example: 'Kyiv' })).toBe('Kyiv');
  });

  it('fills the path and keeps only the query parameters that have a value', () => {
    const op = openApiGroups(doc)[1]!.operations[0]!;
    expect(buildRequestPath(op, { 'path:roomId': '12', 'query:dryRun': '' })).toBe(
      '/rooms/12/bookings'
    );
    expect(buildRequestPath(op, { 'path:roomId': 'a b', 'query:dryRun': 'true' })).toBe(
      '/rooms/a%20b/bookings?dryRun=true'
    );
  });

  it('has nothing to show without a contract', () => {
    expect(openApiGroups(null)).toEqual([]);
  });
});
