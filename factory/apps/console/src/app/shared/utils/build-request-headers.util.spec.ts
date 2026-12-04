import { describe, it, expect } from 'vitest';
import { ParameterLocation } from '@shared/models/parameter-location.enum';
import { buildRequestHeaders } from './build-request-headers.util';

const buildParameter = (name: string, location: ParameterLocation) => ({
  name,
  in: location,
  required: false,
  type: 'string',
  description: null,
  example: '',
  meta: '',
});

describe('buildRequestHeaders', () => {
  const operation = {
    secured: true,
    parameters: [
      buildParameter('X-Trace', ParameterLocation.Header),
      buildParameter('from', ParameterLocation.Query),
    ],
  };

  it('sends the typed header parameters and the bearer token of a secured operation', () => {
    const values = { 'header:X-Trace': 'abc', 'query:from': '2027-01-01' };
    expect(buildRequestHeaders(operation, values, 'token-1')).toEqual({
      'X-Trace': 'abc',
      Authorization: 'Bearer token-1',
    });
  });

  it('leaves out empty headers, and the token of an open operation', () => {
    expect(buildRequestHeaders({ ...operation, secured: false }, {}, 'token-1')).toEqual({});
  });
});
