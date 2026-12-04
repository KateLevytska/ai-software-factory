import { describe, it, expect } from 'vitest';
import { buildRequestPath } from './build-request-path.util';
import { ParameterLocation } from '@shared/models/parameter-location.enum';

describe('requestPath', () => {
  const op = {
    path: '/rooms/{roomId}',
    parameters: [
      {
        name: 'from',
        in: ParameterLocation.Query,
        required: false,
        type: 'string',
        description: null,
        example: '',
        meta: 'query · string',
      },
    ],
  };
  it('encodes path values and drops empty query parameters', () => {
    expect(buildRequestPath(op, { 'path:roomId': '7/8' })).toBe('/rooms/7%2F8');
    expect(buildRequestPath(op, { 'path:roomId': '7', 'query:from': '2026-12-01' })).toBe(
      '/rooms/7?from=2026-12-01'
    );
  });
});
