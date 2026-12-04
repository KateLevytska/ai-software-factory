// The answers of a deletion by the admin, as the contract lists them (BKG-RES-003): nothing back, or a problem.
import { Type } from '@sinclair/typebox';
import { Problem } from './errors.ts';

export const DeleteResponses = {
  204: Type.Null(),
  401: Problem,
  403: Problem,
  404: Problem,
  409: Problem,
};
