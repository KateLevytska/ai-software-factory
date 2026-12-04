import { describe, it, expect } from 'vitest';
import { AuthQueryParam } from './auth-query-param.enum';
import { buildLoginQuery } from './build-login-query.util';

describe('buildLoginQuery', () => {
  it('F-02 AC-1: carries the page the visitor wanted', () => {
    expect(buildLoginQuery('/admin/hotels?page=2')).toEqual({
      [AuthQueryParam.ReturnUrl]: '/admin/hotels?page=2',
    });
  });

  it('F-02 AC-3: carries nothing for the sign-in page itself and for the home page', () => {
    expect(buildLoginQuery('/login')).toEqual({});
    expect(buildLoginQuery('/login?returnUrl=%2Fprofile')).toEqual({});
    expect(buildLoginQuery('/')).toEqual({});
  });
});
