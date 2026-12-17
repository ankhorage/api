import type { DbFieldDefinition } from '@ankhorage/contracts/db';

import { DATABASE_UUID_PATTERN } from '../../constants/database.js';
import type { DatabaseInputResult } from '../../types/database.js';

/*** Convert one transport string into the value type declared by its collection field. */
export function coerceDatabaseFieldValue(
  field: DbFieldDefinition,
  raw: string,
): DatabaseInputResult<unknown> {
  const invalid = {
    ok: false,
    message: `Field ${field.name} must be a valid ${field.type}.`,
  } as const;

  switch (field.type) {
    case 'number': {
      const value = Number(raw);
      return raw.trim() !== '' && Number.isFinite(value) ? { ok: true, value } : invalid;
    }
    case 'boolean':
      return raw === 'true' || raw === 'false' ? { ok: true, value: raw === 'true' } : invalid;
    case 'datetime':
      return Number.isNaN(Date.parse(raw)) ? invalid : { ok: true, value: raw };
    case 'uuid':
      return DATABASE_UUID_PATTERN.test(raw) ? { ok: true, value: raw } : invalid;
    case 'text':
      return { ok: true, value: raw };
    case 'json':
      return {
        ok: false,
        message: `Field ${field.name} of type json cannot be addressed by a transport string.`,
      };
  }
}
