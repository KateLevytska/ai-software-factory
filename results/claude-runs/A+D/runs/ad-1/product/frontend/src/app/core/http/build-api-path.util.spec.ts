import { describe, expect, it } from 'vitest';
import { buildApiPath } from './build-api-path.util';

describe('buildApiPath', () => {
  it('fills the placeholders of a contract path, encoded', () => {
    expect(buildApiPath('/hotels/{id}/rooms', { id: 'a b' })).toBe('/hotels/a%20b/rooms');
    expect(buildApiPath('/hotels')).toBe('/hotels');
  });

  it('refuses a placeholder without a value', () => {
    expect(() => buildApiPath('/hotels/{id}')).toThrow('/hotels/{id}: no value for {id}');
  });
});
