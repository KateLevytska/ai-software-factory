/** Where a parameter of an API operation goes (OpenAPI `in`); cookies are not used. */
export enum ParameterLocation {
  Path = 'path',
  Query = 'query',
  Header = 'header',
}

/** Every location, for reading an untyped OpenAPI document. */
export const PARAMETER_LOCATIONS: ReadonlySet<unknown> = new Set(Object.values(ParameterLocation));
