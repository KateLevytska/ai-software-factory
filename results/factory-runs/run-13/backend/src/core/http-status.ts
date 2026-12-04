// The HTTP status codes the API answers with (BE-CQ-11): named, never bare numbers in code.
// Response schemas keep the numeric keys Fastify and OpenAPI expect ({ 201: Booking }).
export enum HttpStatus {
  Ok = 200,
  Created = 201,
  NoContent = 204,
  BadRequest = 400,
  Unauthorized = 401,
  Forbidden = 403,
  NotFound = 404,
  Conflict = 409,
  PayloadTooLarge = 413,
  UnsupportedMediaType = 415,
  UnprocessableEntity = 422,
  TooManyRequests = 429,
  InternalServerError = 500,
}
