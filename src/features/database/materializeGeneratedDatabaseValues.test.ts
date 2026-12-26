import { expect, test } from 'bun:test';

import type { DatabaseOperationPlan } from '../../types/database.js';

import { materializeGeneratedDatabaseValues } from './materializeGeneratedDatabaseValues.js';
import { validateDatabaseValues } from './validateDatabaseValues.js';

const PLAN = {
  allowed: ['insert', 'update'],
  fields: [
    { generatedOnInsert: 'uuid', name: 'record_key', required: true, type: 'uuid' },
    {
      generatedOnInsert: 'utc-receipt-time',
      name: 'received_at',
      required: true,
      type: 'datetime',
    },
    { name: 'sampled_at', required: true, type: 'datetime' },
    { name: 'value', required: true, type: 'number' },
  ],
  idField: 'record_key',
  table: { table: 'measurements' },
} satisfies DatabaseOperationPlan;

const SAMPLED_AT = '2026-12-17T10:00:00.000Z';

test('materializes declared UUIDs and UTC receipt times for single and bulk inserts', () => {
  const single = validateDatabaseValues(PLAN, { sampled_at: SAMPLED_AT, value: 1.5 }, 'insert');
  const bulk = validateDatabaseValues(
    PLAN,
    [
      { sampled_at: SAMPLED_AT, value: 2.5 },
      { sampled_at: SAMPLED_AT, value: 3.5 },
    ],
    'insert',
  );

  expect(single).toMatchObject({ ok: true });
  expect(bulk).toMatchObject({ ok: true });
  if (!single.ok || !bulk.ok) throw new Error('Expected valid insert values.');

  expectGeneratedRecord(materializeGeneratedDatabaseValues(PLAN, single.value), 1.5);
  const generatedBulk = materializeGeneratedDatabaseValues(PLAN, bulk.value);
  expect(isRecordList(generatedBulk)).toBe(true);
  if (!isRecordList(generatedBulk)) throw new Error('Expected generated bulk insert values.');
  expect(generatedBulk).toHaveLength(2);
  expectGeneratedRecord(generatedBulk[0], 2.5);
  expectGeneratedRecord(generatedBulk[1], 3.5);
});

test('rejects client values for server-generated fields while preserving measurement timestamps', () => {
  expect(
    validateDatabaseValues(
      PLAN,
      { record_key: '00000000-0000-4000-8000-000000000001', sampled_at: SAMPLED_AT, value: 1 },
      'insert',
    ),
  ).toMatchObject({
    message: 'Field record_key is server-generated and cannot be supplied.',
    ok: false,
  });
  expect(validateDatabaseValues(PLAN, { received_at: SAMPLED_AT }, 'update')).toMatchObject({
    message: 'Field received_at is server-generated and cannot be supplied.',
    ok: false,
  });
});

/*** Check generated server fields and the unchanged scientific measurement timestamp. */
function expectGeneratedRecord(value: unknown, measurement: number): void {
  expect(isRecord(value)).toBe(true);
  if (!isRecord(value)) throw new Error('Expected a generated database record.');
  expect(value).toMatchObject({ sampled_at: SAMPLED_AT, value: measurement });
  expect(value.record_key).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  );
  expect(value.received_at).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
}

/*** Identify one materialized database record. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/*** Identify a materialized bulk database insert. */
function isRecordList(value: unknown): value is readonly Record<string, unknown>[] {
  return Array.isArray(value) && value.every(isRecord);
}
