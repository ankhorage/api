import type { DataSchema, DataSchemaRegistry } from '@ankhorage/contracts/data';
import type { DbCrudOperation, DbFieldDefinition, DbTableInput } from '@ankhorage/contracts/db';

/*** Trusted, pre-validated execution plan for one declared database API operation. */
export interface DatabaseOperationPlan {
  readonly allowed: readonly DbCrudOperation[];
  readonly fields: readonly DbFieldDefinition[];
  readonly idField: string;
  readonly table: DbTableInput;
  readonly paging?: {
    readonly limitParameter: string;
    readonly offsetParameter: string;
  };
  /** Explicitly declared request body schema, enforced in addition to the collection fields. */
  readonly requestSchema?: {
    readonly registry: DataSchemaRegistry | undefined;
    readonly schema: DataSchema;
  };
}

/*** A rejected input with a caller-safe explanation. */
export interface DatabaseInputFailure {
  readonly message: string;
  readonly ok: false;
}

/*** Outcome of validating untrusted request input against the declared collection contract. */
export type DatabaseInputResult<TValue> =
  DatabaseInputFailure | { readonly ok: true; readonly value: TValue };
