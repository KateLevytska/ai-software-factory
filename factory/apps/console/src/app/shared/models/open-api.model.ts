import type { ParameterLocation } from './parameter-location.enum';

/** One parameter of an operation, as the API docs form shows it. */
export interface ApiParameterViewModel {
  readonly name: string;
  readonly in: ParameterLocation;
  readonly required: boolean;
  /** Type as people read it: string, integer, string (date), one of a | b. */
  readonly type: string;
  readonly description: string | null;
  readonly example: string;
  /** Where, type and whether required, as one line: `query · string (date) · required`. */
  readonly meta: string;
}

export interface ApiResponseViewModel {
  readonly code: string;
  readonly description: string;
  /** Schema of the body (`Booking`, `Problem`, `Room[]`); null without a body or for an inline one. */
  readonly schema: string | null;
}

/** One operation of the contract (run-3, case 28). */
export interface ApiOperationViewModel {
  /** `GET /rooms/{id}`: unique in the contract. */
  readonly id: string;
  readonly method: string;
  readonly path: string;
  readonly summary: string | null;
  readonly description: string | null;
  readonly parameters: readonly ApiParameterViewModel[];
  /** Example request body built from the schema; null when the operation takes none. */
  readonly body: {
    readonly required: boolean;
    readonly example: string;
    /** Schema of the request body; null for an inline one. */
    readonly schema: string | null;
  } | null;
  readonly responses: readonly ApiResponseViewModel[];
  /** Needs a signed-in user (a security requirement in the contract). */
  readonly secured: boolean;
}

export interface ApiGroupViewModel {
  readonly tag: string;
  readonly operations: readonly ApiOperationViewModel[];
}

/** One field of a schema in the Schemas block (run-3, case 47). */
export interface ApiFieldViewModel {
  readonly name: string;
  readonly type: string;
  readonly required: boolean;
  /** Format, limits, pattern and description, as one line. */
  readonly notes: string;
}

/** One schema of components.schemas: an object with fields or a closed set of values. */
export interface ApiSchemaViewModel {
  readonly name: string;
  readonly description: string | null;
  readonly fields: readonly ApiFieldViewModel[];
  /** The values of an enum schema; empty for an object. */
  readonly values: readonly string[];
}
