import type { DbFieldDefinition, DbRecord } from '@ankhorage/contracts/db';

import { DATABASE_UUID_PATTERN } from '../../constants/database.js';
import type { DatabaseInputResult, DatabaseOperationPlan } from '../../types/database.js';

import { collectDatabaseInputResults } from './collectDatabaseInputResults.js';
import { matchesDataSchema } from './matchesDataSchema.js';

/***
 * Validate an untrusted request body against the declared collection fields.
 *
 * Insert accepts one record or a non-empty record list. Update accepts one partial record and never
 * permits changing the primary key. Undeclared fields are always rejected. An explicitly declared
 * request schema must hold in addition to the collection field declarations.
 */
export function validateDatabaseValues(
  plan: DatabaseOperationPlan,
  body: unknown,
  mode: 'insert',
): DatabaseInputResult<DbRecord | readonly DbRecord[]>;
export function validateDatabaseValues(
  plan: DatabaseOperationPlan,
  body: unknown,
  mode: 'update',
): DatabaseInputResult<DbRecord>;
export function validateDatabaseValues(
  plan: DatabaseOperationPlan,
  body: unknown,
  mode: 'insert' | 'update',
): DatabaseInputResult<DbRecord | readonly DbRecord[]> {
  const { requestSchema } = plan;
  if (requestSchema && !matchesDataSchema(body, requestSchema.schema, requestSchema.registry)) {
    return invalid('Request body does not satisfy the declared request schema.');
  }

  if (mode === 'insert' && Array.isArray(body)) {
    if (body.length === 0) return invalid('Request body must contain at least one record.');
    const records = collectDatabaseInputResults(
      body.map((entry: unknown) => validateRecord(plan, entry, mode)),
    );
    return records.ok ? { ok: true, value: records.value } : records;
  }

  return validateRecord(plan, body, mode);
}

/*** Validate one record object field by field. */
function validateRecord(
  plan: DatabaseOperationPlan,
  value: unknown,
  mode: 'insert' | 'update',
): DatabaseInputResult<DbRecord> {
  if (!isPlainObject(value)) return invalid('Request body must be a JSON object.');

  const entries = Object.entries(value);
  if (mode === 'update' && entries.length === 0) {
    return invalid('Request body must contain at least one field.');
  }

  const checked = collectDatabaseInputResults(
    entries.map(([name, fieldValue]) => validateEntry(plan, mode, name, fieldValue)),
  );
  if (!checked.ok) return checked;

  const missing = plan.fields.find(
    (field) =>
      mode === 'insert' &&
      field.required === true &&
      field.defaultValue === undefined &&
      field.generatedOnInsert === undefined &&
      (!Object.hasOwn(value, field.name) || value[field.name] === null),
  );
  if (missing) return invalid(`Field ${missing.name} is required.`);

  return { ok: true, value: Object.fromEntries(checked.value) };
}

/*** Validate one name/value pair and return it unchanged when it satisfies its declaration. */
function validateEntry(
  plan: DatabaseOperationPlan,
  mode: 'insert' | 'update',
  name: string,
  value: unknown,
): DatabaseInputResult<readonly [string, unknown]> {
  const field = plan.fields.find((candidate) => candidate.name === name);
  if (!field) return invalid(`Field ${name} is not declared for this collection.`);
  if (field.generatedOnInsert !== undefined) {
    return invalid(`Field ${name} is server-generated and cannot be supplied.`);
  }
  if (mode === 'update' && name === plan.idField) {
    return invalid(`Field ${name} identifies the record and cannot be updated.`);
  }
  if (value === null) {
    return field.required === true
      ? invalid(`Field ${name} is required and cannot be null.`)
      : { ok: true, value: [name, value] };
  }
  return matchesFieldType(field, value)
    ? { ok: true, value: [name, value] }
    : invalid(`Field ${name} must be a valid ${field.type}.`);
}

/*** Check one JSON value against the declared field type. */
function matchesFieldType(field: DbFieldDefinition, value: unknown): boolean {
  switch (field.type) {
    case 'boolean':
      return typeof value === 'boolean';
    case 'datetime':
      return typeof value === 'string' && !Number.isNaN(Date.parse(value));
    case 'json':
      return value !== undefined;
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'text':
      return typeof value === 'string';
    case 'uuid':
      return typeof value === 'string' && DATABASE_UUID_PATTERN.test(value);
  }
}

/*** Accept only non-array JSON objects. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/*** Create one deterministic validation failure. */
function invalid(message: string): { readonly message: string; readonly ok: false } {
  return { ok: false, message };
}
