import { describe, it, expect } from 'vitest';
import { openApiSchemas } from './open-api-schemas.util';

const doc = {
  components: {
    schemas: {
      Role: { type: 'string', enum: ['CUSTOMER', 'ADMIN'], description: 'Who signs in' },
      RoomRateInput: {
        type: 'object',
        required: ['from'],
        properties: {
          from: { type: 'string', format: 'date', description: 'First night' },
          guests: { type: 'integer', minimum: 1, maximum: 6 },
        },
      },
      RoomRate: {
        allOf: [
          { $ref: '#/components/schemas/RoomRateInput' },
          {
            type: 'object',
            required: ['id'],
            properties: { id: { type: 'string', format: 'uuid' } },
          },
        ],
      },
    },
  },
};

describe('openApiSchemas', () => {
  it('lists enums with their values and objects with typed fields, limits and descriptions', () => {
    const [role, input, rate] = openApiSchemas(doc);
    expect(role).toEqual({
      name: 'Role',
      description: 'Who signs in',
      fields: [],
      values: ['CUSTOMER', 'ADMIN'],
    });
    expect(input!.fields).toEqual([
      { name: 'from', type: 'string (date)', required: true, notes: 'format date · First night' },
      { name: 'guests', type: 'integer', required: false, notes: '1..6' },
    ]);
    expect(rate!.fields.map(field => `${field.name}:${field.required}`)).toEqual([
      'from:true',
      'guests:false',
      'id:true',
    ]);
  });

  it('has nothing without a contract', () => {
    expect(openApiSchemas(null)).toEqual([]);
  });
});
