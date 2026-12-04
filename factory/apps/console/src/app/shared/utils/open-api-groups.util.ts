import { PARAMETER_LOCATIONS, ParameterLocation } from '@shared/models/parameter-location.enum';
import type {
  ApiGroupViewModel,
  ApiOperationViewModel,
  ApiParameterViewModel,
} from '@shared/models/open-api.model';
import { MAX_SCHEMA_DEPTH } from '@shared/config/console.config';

type Json = Record<string, unknown>;

const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
const UNTAGGED = 'Other';

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const readText = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

/** The schema a `$ref: '#/components/…'` points to; the value itself otherwise. */
function resolve(doc: Json, value: unknown): Json {
  if (!isObject(value)) return {};
  const ref = value['$ref'];
  if (typeof ref !== 'string' || !ref.startsWith('#/')) return value;
  let target: unknown = doc;
  for (const part of ref.slice(2).split('/')) target = isObject(target) ? target[part] : undefined;
  return isObject(target) ? target : {};
}

/** A type as people read it. */
export function describeSchemaType(doc: Json, raw: unknown): string {
  const schema = resolve(doc, raw);
  if (Array.isArray(schema['enum'])) return `one of ${schema['enum'].map(String).join(' | ')}`;
  const type = Array.isArray(schema['type'])
    ? schema['type'].join(' | ')
    : readText(schema['type']);
  if (type === 'array') return `array of ${describeSchemaType(doc, schema['items'])}`;
  const format = readText(schema['format']);
  return `${type ?? 'object'}${format ? ` (${format})` : ''}`;
}

/** Example values of string formats; any other string is `string`. */
const STRING_EXAMPLES: Readonly<Record<string, string>> = {
  date: '2026-12-01',
  'date-time': '2026-12-01T14:00:00Z',
  email: 'guest@example.com',
  uuid: '00000000-0000-4000-8000-000000000000',
};

/** The example a schema gives itself: example, first of examples, default, first enum value. */
function findGivenExample(schema: Json): { readonly value: unknown } | null {
  if ('example' in schema) return { value: schema['example'] };
  if (Array.isArray(schema['examples']) && schema['examples'].length)
    return { value: schema['examples'][0] };
  if ('default' in schema) return { value: schema['default'] };
  if (Array.isArray(schema['enum']) && schema['enum'].length) return { value: schema['enum'][0] };
  return null;
}

/** The example of a composed schema: the first of oneOf / anyOf, every part of allOf merged. */
function buildComposedExample(
  doc: Json,
  schema: Json,
  depth: number
): { readonly value: unknown } | null {
  const first = [schema['oneOf'], schema['anyOf']].find(
    (options): options is unknown[] => Array.isArray(options) && options.length > 0
  );
  if (first) return { value: buildExample(doc, first[0], depth + 1) };
  if (!Array.isArray(schema['allOf'])) return null;
  const parts = schema['allOf'].map(part => buildExample(doc, part, depth + 1));
  return { value: Object.assign({}, ...parts) };
}

const buildNumberExample = (schema: Json): number =>
  typeof schema['minimum'] === 'number' ? schema['minimum'] : 1;

/** The example of a plain schema, by its type; an object has one per property. */
function buildTypedExample(doc: Json, schema: Json, depth: number): unknown {
  const declared: unknown = schema['type'];
  const type: unknown = Array.isArray(declared) ? (declared as unknown[])[0] : declared;
  if (type === 'string') return STRING_EXAMPLES[readText(schema['format']) ?? ''] ?? 'string';
  if (type === 'integer' || type === 'number') return buildNumberExample(schema);
  if (type === 'boolean') return true;
  if (type === 'array') return [buildExample(doc, schema['items'], depth + 1)];
  const properties = isObject(schema['properties']) ? schema['properties'] : {};
  return Object.fromEntries(
    Object.entries(properties).map(([name, value]) => [name, buildExample(doc, value, depth + 1)])
  );
}

/** An example value built from a schema: its own example, a composed one, or one per type. */
export function buildExample(doc: Json, raw: unknown, depth = 0): unknown {
  if (depth > MAX_SCHEMA_DEPTH) return null;
  const schema = resolve(doc, raw);
  const known = findGivenExample(schema) ?? buildComposedExample(doc, schema, depth);
  return known ? known.value : buildTypedExample(doc, schema, depth);
}

function buildParameter(doc: Json, json: Json): ApiParameterViewModel {
  const example = 'example' in json ? json['example'] : buildExample(doc, json['schema']);
  const required = json['in'] === ParameterLocation.Path || json['required'] === true;
  const type = describeSchemaType(doc, json['schema']);
  return {
    name: String(json['name']),
    in: json['in'] as ApiParameterViewModel['in'],
    required,
    type,
    description: readText(json['description']),
    example: typeof example === 'object' ? JSON.stringify(example) : String(example ?? ''),
    meta: [json['in'], type, required ? 'required' : null].filter(Boolean).join(' · '),
  };
}

function listParameters(doc: Json, raw: unknown): ApiParameterViewModel[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(item => resolve(doc, item))
    .filter(json => PARAMETER_LOCATIONS.has(json['in']))
    .map(json => buildParameter(doc, json));
}

/** The name of the schema a `$ref` (or an array of it) points to; null for an inline schema. */
export function readSchemaRef(value: unknown): string | null {
  if (!isObject(value)) return null;
  if (typeof value['$ref'] === 'string') return value['$ref'].split('/').pop() ?? null;
  const items = value['type'] === 'array' ? readSchemaRef(value['items']) : null;
  return items ? `${items}[]` : null;
}

/** The schema of a response's JSON (or problem) body. */
function describeResponseSchema(doc: Json, response: unknown): string | null {
  const content = resolve(doc, response)['content'];
  if (!isObject(content)) return null;
  return readSchemaRef(resolve(doc, Object.values(content)[0])['schema']);
}

/** Where an operation sits in the document. */
interface OperationPlace {
  readonly path: string;
  readonly item: Json;
  /** The document requires sign-in unless an operation says otherwise. */
  readonly secured: boolean;
}

/** Parameters of the path and of the operation, each once (the operation's own come later). */
function removeDuplicateParameters(
  params: readonly ApiParameterViewModel[]
): ApiParameterViewModel[] {
  return params.filter(
    (param, i) =>
      params.findIndex(other => other.name === param.name && other.in === param.in) === i
  );
}

/** The request body: required or not, its schema and an example; null without one. */
function buildBody(doc: Json, raw: unknown): ApiOperationViewModel['body'] {
  const body = resolve(doc, raw);
  const content = isObject(body['content']) ? body['content'] : {};
  if (!Object.keys(content).length) return null;
  const media = resolve(doc, content['application/json'] ?? Object.values(content)[0]);
  const example = 'example' in media ? media['example'] : buildExample(doc, media['schema']);
  return {
    required: body['required'] === true,
    schema: readSchemaRef(media['schema']),
    example: JSON.stringify(example, null, 2),
  };
}

function listResponses(doc: Json, raw: unknown): ApiOperationViewModel['responses'] {
  const responses = isObject(raw) ? raw : {};
  return Object.entries(responses).map(([code, value]) => ({
    code,
    description: readText(resolve(doc, value)['description']) ?? '',
    schema: describeResponseSchema(doc, value),
  }));
}

function buildOperation(doc: Json, place: OperationPlace, method: string): ApiOperationViewModel {
  const op = resolve(doc, place.item[method]);
  return {
    id: `${method.toUpperCase()} ${place.path}`,
    method: method.toUpperCase(),
    path: place.path,
    summary: readText(op['summary']),
    description: readText(op['description']),
    parameters: removeDuplicateParameters([
      ...listParameters(doc, place.item['parameters']),
      ...listParameters(doc, op['parameters']),
    ]),
    body: buildBody(doc, op['requestBody']),
    responses: listResponses(doc, op['responses']),
    secured: Array.isArray(op['security']) ? op['security'].length > 0 : place.secured,
  };
}

/** The first tag of an operation names its group. */
function tagOf(op: unknown): string {
  const tags = isObject(op) ? op['tags'] : null;
  return Array.isArray(tags) && typeof tags[0] === 'string' ? tags[0] : UNTAGGED;
}

/** The operations of one path, with the tag each goes under. */
function listOperationsAt(
  doc: Json,
  place: OperationPlace
): { tag: string; operation: ApiOperationViewModel }[] {
  return METHODS.filter(method => isObject(place.item[method])).map(method => ({
    tag: tagOf(place.item[method]),
    operation: buildOperation(doc, place, method),
  }));
}

/** The operations of an OpenAPI document, grouped by their first tag, in the document's order. */
export function openApiGroups(doc: Json | null): ApiGroupViewModel[] {
  if (!doc || !isObject(doc['paths'])) return [];
  const secured = Array.isArray(doc['security']) && doc['security'].length > 0;
  const operations = Object.entries(doc['paths']).flatMap(([path, item]) =>
    listOperationsAt(doc, { path, item: resolve(doc, item), secured })
  );
  const groups = new Map<string, ApiOperationViewModel[]>();
  for (const { tag, operation } of operations)
    groups.set(tag, [...(groups.get(tag) ?? []), operation]);
  return [...groups].map(([tag, grouped]) => ({ tag, operations: grouped }));
}
