import { describe, it, expect } from 'vitest';
import { omitKey } from './omit-key.util';

describe('omitKey', () => {
  it('drops the key and keeps the original record', () => {
    const palette = { primary: '#000', accent: '#fff' };
    expect(omitKey(palette, 'primary')).toEqual({ accent: '#fff' });
    expect(palette).toEqual({ primary: '#000', accent: '#fff' });
  });
});
