import type { DatabaseInputFailure, DatabaseInputResult } from '../../types/database.js';

/*** Merge independent input results into one list result that reports the first failure. */
export function collectDatabaseInputResults<TValue>(
  results: readonly DatabaseInputResult<TValue>[],
): DatabaseInputResult<readonly TValue[]> {
  const failure = results.find((result): result is DatabaseInputFailure => !result.ok);
  if (failure) return failure;

  return { ok: true, value: results.flatMap((result) => (result.ok ? [result.value] : [])) };
}
