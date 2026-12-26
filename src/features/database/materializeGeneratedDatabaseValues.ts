import type { DbFieldDefinition, DbRecord } from '@ankhorage/contracts/db';

import type { DatabaseOperationPlan } from '../../types/database.js';

/*** Add declared server-owned UUIDs and UTC receipt times to authorized insert values. */
export function materializeGeneratedDatabaseValues(
  plan: DatabaseOperationPlan,
  values: DbRecord | readonly DbRecord[],
): DbRecord | readonly DbRecord[] {
  return isRecordList(values)
    ? values.map((value) => materializeRecord(plan.fields, value))
    : materializeRecord(plan.fields, values);
}

/*** Distinguish a validated bulk insert from one validated record. */
function isRecordList(values: DbRecord | readonly DbRecord[]): values is readonly DbRecord[] {
  return Array.isArray(values);
}

/*** Materialize the generated fields for one already validated record. */
function materializeRecord(fields: readonly DbFieldDefinition[], value: DbRecord): DbRecord {
  return fields.reduce<DbRecord>((record, field) => {
    const generated = generatedOnInsertValue(field);
    return generated === undefined ? record : { ...record, [field.name]: generated };
  }, value);
}

/*** Generate the one server value described by a declared insert-generation contract. */
function generatedOnInsertValue(field: DbFieldDefinition): string | undefined {
  switch (field.generatedOnInsert) {
    case 'utc-receipt-time':
      return new Date().toISOString();
    case 'uuid':
      return crypto.randomUUID();
    case undefined:
      return undefined;
  }
}
