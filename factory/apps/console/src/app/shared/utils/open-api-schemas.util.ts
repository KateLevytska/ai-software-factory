import type { ApiFieldViewModel, ApiSchemaViewModel } from '@shared/models/open-api.model';
import { describeSchemaType } from './open-api-groups.util';

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Limits of a field as people read them: `format date`, `1..30`, `max 254 chars`, `pattern ^AC-`. */
function describeLimits(schema: Json): string[] {
  const describeRange = (min: unknown, max: unknown, unit: string) =>
    min !== undefined || max !== undefined
      ? [`${String(min ?? '')}..${String(max ?? '')}${unit}`]
      : [];
  return [
    ...(typeof schema['format'] === 'string' ? [`format ${schema['format']}`] : []),
    ...describeRange(schema['minimum'], schema['maximum'], ''),
    ...describeRange(schema['minLength'], schema['maxLength'], ' chars'),
    ...describeRange(schema['minItems'], schema['maxItems'], ' items'),
    ...(typeof schema['pattern'] === 'string' ? [`pattern ${schema['pattern']}`] : []),
  ];
}

/** The fields of an object schema (with the fields of what it extends through allOf). */
function listFields(doc: Json, schema: Json): ApiFieldViewModel[] {
  const parts = Array.isArray(schema['allOf']) ? schema['allOf'].filter(isObject) : [schema];
  return parts.flatMap(part => {
    const own = resolveRef(doc, part);
    const required = new Set(Array.isArray(own['required']) ? own['required'].map(String) : []);
    const properties = isObject(own['properties']) ? own['properties'] : {};
    return Object.entries(properties).map(([name, raw]) => {
      const field = isObject(raw) ? raw : {};
      const description = typeof field['description'] === 'string' ? field['description'] : '';
      return {
        name,
        type: describeSchemaType(doc, field),
        required: required.has(name),
        notes: [...describeLimits(field), description].filter(Boolean).join(' · '),
      };
    });
  });
}

function resolveRef(doc: Json, value: Json): Json {
  const ref = value['$ref'];
  if (typeof ref !== 'string' || !ref.startsWith('#/')) return value;
  let target: unknown = doc;
  for (const part of ref.slice(2).split('/')) target = isObject(target) ? target[part] : undefined;
  return isObject(target) ? target : {};
}

/** Every schema of the contract's components.schemas, in the document's order (run-3, case 47). */
export function openApiSchemas(doc: Json | null): ApiSchemaViewModel[] {
  const components = isObject(doc?.['components']) ? doc['components'] : {};
  const schemas = isObject(components['schemas']) ? components['schemas'] : {};
  return Object.entries(schemas)
    .filter((entry): entry is [string, Json] => isObject(entry[1]))
    .map(([name, schema]) => ({
      name,
      description: typeof schema['description'] === 'string' ? schema['description'] : null,
      fields: Array.isArray(schema['enum']) ? [] : listFields(doc ?? {}, schema),
      values: Array.isArray(schema['enum']) ? schema['enum'].map(String) : [],
    }));
}
