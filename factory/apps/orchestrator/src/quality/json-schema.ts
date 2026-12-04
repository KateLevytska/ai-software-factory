// Validator for the JSON Schema subset the agent I/O contracts use
// (io-contract.json, draft 2020-12 keywords): type, enum, const, required,
// properties, additionalProperties, items, contains, minItems, minLength,
// maxLength, pattern, minimum, allOf, if/then/else and local $ref. Unknown
// keywords are ignored, as the specification prescribes for annotations.

export type Schema = { readonly [keyword: string]: unknown } | boolean;

export interface SchemaError {
  readonly path: string; // JSON pointer of the offending value, e.g. /acTrace/0/status
  readonly message: string;
}

type SchemaObject = { readonly [keyword: string]: unknown };
type JsonObject = Record<string, unknown>;

const ROOT_POINTER = '/';
const LOCAL_REF = '#';

const describeType = (value: unknown): string => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
};

const hasType = (value: unknown, type: string): boolean => {
  const actual = describeType(value);
  return actual === type || (type === 'number' && actual === 'integer');
};

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isDeepEqual = (left: unknown, right: unknown): boolean =>
  JSON.stringify(left) === JSON.stringify(right);

const readNumber = (schema: SchemaObject, keyword: string): number | null =>
  typeof schema[keyword] === 'number' ? schema[keyword] : null;

/** One error when the condition fails. */
const expect = (holds: boolean, path: string, message: () => string): SchemaError[] =>
  holds ? [] : [{ path: path || ROOT_POINTER, message: message() }];

/** Resolves a local reference such as "#/$defs/artifactRef" against the root document. */
function resolveRef(root: Schema, ref: string): Schema {
  if (!ref.startsWith(LOCAL_REF)) throw new Error(`only local $ref is supported, got ${ref}`);
  const keys = ref
    .slice(1)
    .split('/')
    .filter(Boolean)
    .map(raw => raw.replace(/~1/g, '/').replace(/~0/g, '~'));
  const node = keys.reduce<unknown>(
    (current, key) => (isObject(current) ? current[key] : undefined),
    root
  );
  if (node === undefined) throw new Error(`unresolved $ref ${ref}`);
  return node as Schema;
}

class SchemaValidator {
  private readonly root: Schema;

  constructor(root: Schema) {
    this.root = root;
  }

  check(value: unknown, schema: Schema, path: string): SchemaError[] {
    if (schema === true) return [];
    if (schema === false)
      return [{ path: path || ROOT_POINTER, message: 'no value is allowed here' }];
    const referenced =
      typeof schema['$ref'] === 'string'
        ? this.check(value, resolveRef(this.root, schema['$ref']), path)
        : [];
    const wrongType = this.checkType(value, schema, path);
    // A wrong type makes every other keyword meaningless for this value.
    if (wrongType.length) return [...referenced, ...wrongType];
    return [
      ...referenced,
      ...this.checkValue(value, schema, path),
      ...this.checkString(value, schema, path),
      ...this.checkArray(value, schema, path),
      ...this.checkObject(value, schema, path),
      ...this.checkCombinators(value, schema, path),
    ];
  }

  private checkType(value: unknown, schema: SchemaObject, path: string): SchemaError[] {
    if (schema['type'] === undefined) return [];
    const types = (Array.isArray(schema['type']) ? schema['type'] : [schema['type']]) as string[];
    return expect(
      types.some(type => hasType(value, type)),
      path,
      () => `expected ${types.join(' | ')}, got ${describeType(value)}`
    );
  }

  /** enum, const and minimum. */
  private checkValue(value: unknown, schema: SchemaObject, path: string): SchemaError[] {
    const options = Array.isArray(schema['enum']) ? (schema['enum'] as unknown[]) : null;
    const minimum = readNumber(schema, 'minimum');
    return [
      ...(options
        ? expect(
            options.some(option => isDeepEqual(option, value)),
            path,
            () => `must be one of ${options.map(option => JSON.stringify(option)).join(', ')}`
          )
        : []),
      ...('const' in schema
        ? expect(
            isDeepEqual(schema['const'], value),
            path,
            () => `must equal ${JSON.stringify(schema['const'])}`
          )
        : []),
      ...(typeof value === 'number' && minimum !== null
        ? expect(value >= minimum, path, () => `less than ${minimum}`)
        : []),
    ];
  }

  private checkString(value: unknown, schema: SchemaObject, path: string): SchemaError[] {
    if (typeof value !== 'string') return [];
    const minLength = readNumber(schema, 'minLength');
    const maxLength = readNumber(schema, 'maxLength');
    const pattern = typeof schema['pattern'] === 'string' ? schema['pattern'] : null;
    return [
      ...(minLength === null
        ? []
        : expect(value.length >= minLength, path, () => `shorter than ${minLength} characters`)),
      ...(maxLength === null
        ? []
        : expect(value.length <= maxLength, path, () => `longer than ${maxLength} characters`)),
      ...(pattern === null
        ? []
        : expect(new RegExp(pattern, 'u').test(value), path, () => `does not match ${pattern}`)),
    ];
  }

  private checkArray(value: unknown, schema: SchemaObject, path: string): SchemaError[] {
    if (!Array.isArray(value)) return [];
    const minItems = readNumber(schema, 'minItems');
    const items = schema['items'] as Schema | undefined;
    const contains = schema['contains'] as Schema | undefined;
    return [
      ...(minItems === null
        ? []
        : expect(value.length >= minItems, path, () => `needs at least ${minItems} item(s)`)),
      ...(items === undefined
        ? []
        : value.flatMap((item, index) => this.check(item, items, `${path}/${index}`))),
      ...(contains === undefined
        ? []
        : expect(
            value.some(item => this.check(item, contains, '').length === 0),
            path,
            () => `no item matches ${JSON.stringify(contains)}`
          )),
    ];
  }

  private checkObject(value: unknown, schema: SchemaObject, path: string): SchemaError[] {
    if (!isObject(value)) return [];
    const required = Array.isArray(schema['required']) ? (schema['required'] as string[]) : [];
    return [
      ...required
        .filter(key => value[key] === undefined)
        .map(key => ({ path: `${path}/${key}`, message: 'is required' })),
      ...Object.entries(value)
        .filter(([, child]) => child !== undefined)
        .flatMap(([key, child]) => this.checkProperty({ key, value: child }, schema, path)),
    ];
  }

  /** A property: by its own schema, or by additionalProperties. */
  private checkProperty(
    property: { readonly key: string; readonly value: unknown },
    schema: SchemaObject,
    parent: string
  ): SchemaError[] {
    const properties = isObject(schema['properties'])
      ? (schema['properties'] as Record<string, Schema>)
      : {};
    const path = `${parent}/${property.key}`;
    const own = properties[property.key];
    if (own !== undefined) return this.check(property.value, own, path);
    const additional = schema['additionalProperties'];
    if (additional === false) return [{ path, message: 'is not allowed' }];
    return isObject(additional) ? this.check(property.value, additional as Schema, path) : [];
  }

  /** allOf and if/then/else. */
  private checkCombinators(value: unknown, schema: SchemaObject, path: string): SchemaError[] {
    const all = Array.isArray(schema['allOf']) ? (schema['allOf'] as Schema[]) : [];
    const condition = schema['if'] as Schema | undefined;
    const holds = condition !== undefined && this.check(value, condition, path).length === 0;
    const branch = (holds ? schema['then'] : schema['else']) as Schema | undefined;
    return [
      ...all.flatMap(sub => this.check(value, sub, path)),
      ...(condition !== undefined && branch !== undefined ? this.check(value, branch, path) : []),
    ];
  }
}

export function validate(value: unknown, schema: Schema, root: Schema = schema): SchemaError[] {
  return new SchemaValidator(root).check(value, schema, '');
}
