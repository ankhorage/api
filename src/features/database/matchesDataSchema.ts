import type { DataSchema, DataSchemaRegistry } from '@ankhorage/contracts/data';

const MAX_SCHEMA_DEPTH = 64;

/***
 * Check one JSON value against a declared `DataSchema`.
 *
 * Supports types, nullability, enum and const, object properties, required and
 * additionalProperties, array items, composition and named schema references. Unresolvable
 * references fail closed. Annotation-only keywords such as `format` are not enforced.
 */
export function matchesDataSchema(
  value: unknown,
  schema: DataSchema,
  registry: DataSchemaRegistry | undefined,
): boolean {
  return matchesAtDepth(value, schema, registry, 0);
}

/*** Evaluate one schema node while bounding reference and composition recursion. */
function matchesAtDepth(
  value: unknown,
  schema: DataSchema,
  registry: DataSchemaRegistry | undefined,
  depth: number,
): boolean {
  if (depth > MAX_SCHEMA_DEPTH) return false;
  const next = (candidate: unknown, child: DataSchema): boolean =>
    matchesAtDepth(candidate, child, registry, depth + 1);

  if (schema.ref !== undefined) {
    const referenced = new Map(Object.entries(registry ?? {})).get(schema.ref.id);
    if (referenced === undefined || !next(value, referenced)) return false;
  }
  if (value === null && schema.nullable === true) return true;

  return (
    matchesType(value, schema) &&
    matchesLiterals(value, schema) &&
    matchesComposition(value, schema, next) &&
    matchesObject(value, schema, next) &&
    matchesArray(value, schema, next)
  );
}

/*** Check the declared const and enum values. */
function matchesLiterals(value: unknown, schema: DataSchema): boolean {
  return (
    (schema.const === undefined || isDeepEqual(value, schema.const)) &&
    (schema.enum === undefined || schema.enum.some((entry) => isDeepEqual(value, entry)))
  );
}

/*** Check allOf, anyOf and oneOf compositions. */
function matchesComposition(
  value: unknown,
  schema: DataSchema,
  next: (candidate: unknown, child: DataSchema) => boolean,
): boolean {
  return (
    (schema.allOf?.every((child) => next(value, child)) ?? true) &&
    (schema.anyOf === undefined || schema.anyOf.some((child) => next(value, child))) &&
    (schema.oneOf === undefined || schema.oneOf.filter((child) => next(value, child)).length === 1)
  );
}

/*** Check the declared item schema of an array value. */
function matchesArray(
  value: unknown,
  schema: DataSchema,
  next: (candidate: unknown, child: DataSchema) => boolean,
): boolean {
  const { items } = schema;
  return !Array.isArray(value) || items === undefined || value.every((entry) => next(entry, items));
}

/*** Check the declared primitive type or type list. */
function matchesType(value: unknown, schema: DataSchema): boolean {
  if (schema.type === undefined) return true;
  const types = typeof schema.type === 'string' ? [schema.type] : schema.type;
  return types.some((type) => {
    switch (type) {
      case 'array':
        return Array.isArray(value);
      case 'boolean':
        return typeof value === 'boolean';
      case 'integer':
        return typeof value === 'number' && Number.isInteger(value);
      case 'null':
        return value === null;
      case 'number':
        return typeof value === 'number' && Number.isFinite(value);
      case 'object':
        return isRecord(value);
      case 'string':
        return typeof value === 'string';
    }
  });
}

/*** Check declared properties, required names and additional properties of an object value. */
function matchesObject(
  value: unknown,
  schema: DataSchema,
  next: (candidate: unknown, child: DataSchema) => boolean,
): boolean {
  if (!isRecord(value)) return true;
  const declared = new Map(Object.entries(schema.properties ?? {}));

  const requiredPresent = (schema.required ?? []).every((name) => Object.hasOwn(value, name));
  return (
    requiredPresent &&
    Object.entries(value).every(([name, entry]) => {
      const property = declared.get(name);
      if (property !== undefined) return next(entry, property);
      if (schema.additionalProperties === false) return false;
      return typeof schema.additionalProperties === 'object'
        ? next(entry, schema.additionalProperties)
        : true;
    })
  );
}

/*** Compare two JSON values structurally. */
function isDeepEqual(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((entry: unknown, index) => isDeepEqual(entry, right.at(index)))
    );
  }
  if (isRecord(left) && isRecord(right)) {
    const rightEntries = new Map(Object.entries(right));
    const leftEntries = Object.entries(left);
    return (
      leftEntries.length === rightEntries.size &&
      leftEntries.every(
        ([key, entry]) => rightEntries.has(key) && isDeepEqual(entry, rightEntries.get(key)),
      )
    );
  }
  return left === right;
}

/*** Accept only non-array JSON objects. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
