import type { DatabaseDataSourceConfig, DataSchema } from '@ankhorage/contracts/data';
import type { DbCollectionDefinition, DbCrudOperation } from '@ankhorage/contracts/db';

import type { ApiOperationBinding } from '../../types/api.js';
import type { DatabaseOperationPlan } from '../../types/database.js';

const OPERATIONS_BY_INTENT: Readonly<Record<string, readonly DbCrudOperation[]>> = {
  create: ['insert'],
  delete: ['delete'],
  read: ['select', 'findById'],
  update: ['update'],
};

/***
 * Resolve the trusted execution plan of one declared database operation.
 *
 * Everything is derived from the server-side declaration: the data source, the collection and its
 * fields, the effective schema and the allowed adapter operations. Inconsistent declarations throw
 * before the API runtime is exposed.
 */
export function resolveDatabaseOperationPlan(
  binding: ApiOperationBinding,
  dataSource: DatabaseDataSourceConfig,
): DatabaseOperationPlan {
  const { operation, operationId } = binding;
  const target = operation.database;
  if (operation.protocol !== 'database' || !target) {
    throw new Error(`API operation ${operationId} does not declare a database target.`);
  }

  const compatible = OPERATIONS_BY_INTENT[operation.intent] ?? [];
  if (
    target.operations.length === 0 ||
    target.operations.some((candidate) => !compatible.includes(candidate))
  ) {
    throw new Error(
      `API operation ${operationId} declares database operations that do not match intent ${operation.intent}.`,
    );
  }

  const collection = resolveCollection(binding, dataSource);
  const idField = collection.primaryKey ?? 'id';
  const needsId = target.operations.some((name) => name !== 'select' && name !== 'insert');
  if (needsId && !collection.fields.some((field) => field.name === idField)) {
    throw new Error(
      `Collection ${collection.name} does not declare its identifier field ${idField}.`,
    );
  }

  const schema = target.schema ?? collection.schema;
  return {
    allowed: target.operations,
    fields: collection.fields,
    idField,
    table: { table: collection.name, ...(schema === undefined ? {} : { schema }) },
    ...(target.operations.includes('select') ? resolvePaging(binding) : {}),
    ...resolveRequestSchema(binding),
  };
}

/*** Resolve the declared collection and reject conflicting or empty declarations. */
function resolveCollection(
  binding: ApiOperationBinding,
  dataSource: DatabaseDataSourceConfig,
): DbCollectionDefinition {
  const target = binding.operation.database;
  const collections = new Map(Object.entries(dataSource.collections ?? {}));
  const collection = collections.get(target?.collection ?? '');
  if (!target || collection?.name !== target.collection) {
    throw new Error(
      `API operation ${binding.operationId} targets undeclared collection ${target?.collection}.`,
    );
  }
  if (target.schema !== undefined && collection.schema !== undefined) {
    if (target.schema !== collection.schema) {
      throw new Error(
        `API operation ${binding.operationId} declares conflicting collection schemas.`,
      );
    }
  }
  if (collection.fields.length === 0) {
    throw new Error(`Collection ${collection.name} declares no fields.`);
  }
  return collection;
}

/*** Resolve the limit/offset parameter names of a paged select operation. */
function resolvePaging(binding: ApiOperationBinding): Pick<DatabaseOperationPlan, 'paging'> {
  const { pagination } = binding.operation;
  if (!pagination) return {};
  if (pagination.kind !== 'limit-offset') {
    throw new Error(
      `API operation ${binding.operationId} declares unsupported pagination kind ${pagination.kind}.`,
    );
  }
  return {
    paging: {
      limitParameter: pagination.limitParameter ?? 'limit',
      offsetParameter: pagination.offsetParameter ?? 'offset',
    },
  };
}

/*** Resolve the explicitly declared request schema; an unknown schema reference is a configuration error. */
function resolveRequestSchema(
  binding: ApiOperationBinding,
): Pick<DatabaseOperationPlan, 'requestSchema'> {
  const { request } = binding.operation;
  const registry = binding.definition.schemas;
  const schema: DataSchema | undefined =
    request?.schema ?? (request?.schemaRef === undefined ? undefined : { ref: request.schemaRef });
  if (schema === undefined) return {};

  if (request?.schemaRef !== undefined && request.schema === undefined) {
    const known = new Map(Object.entries(registry ?? {})).has(request.schemaRef.id);
    if (!known) {
      throw new Error(
        `API operation ${binding.operationId} references unknown request schema ${request.schemaRef.id}.`,
      );
    }
  }
  return { requestSchema: { registry, schema } };
}
