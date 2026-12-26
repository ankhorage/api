import type {
  DbAdapter,
  DbCrudOperation,
  DbFilter,
  DbRecord,
  DbResult,
} from '@ankhorage/contracts/db';

import type { ApiHandler, ApiHandlerResponse, ApiRequest } from '../../types/api.js';
import type { DatabaseInputResult, DatabaseOperationPlan } from '../../types/database.js';

import { coerceDatabaseFieldValue } from './coerceDatabaseFieldValue.js';
import { materializeGeneratedDatabaseValues } from './materializeGeneratedDatabaseValues.js';
import { parseDatabaseSelectQuery } from './parseDatabaseSelectQuery.js';
import { validateDatabaseValues } from './validateDatabaseValues.js';

/***
 * Create the generic handler that executes one declared database operation through `DbAdapter`.
 *
 * The adapter method is chosen from the declared intent and the allowed operations. Responses
 * reflect the adapter result only: failures are never reported as success, and affected-row
 * semantics are claimed only when the adapter declares the optional `returning` capability.
 */
export function createDatabaseOperationHandler(input: {
  readonly adapter: DbAdapter;
  readonly intent: string;
  readonly plan: DatabaseOperationPlan;
}): ApiHandler {
  return async (request) => {
    const operation = selectOperation(input.plan, input.intent, request);
    if (!operation) return errorResponse(403, 'operation_not_allowed', request.operationId);

    return executeAsync(input.adapter, input.plan, operation, request);
  };
}

/*** Choose the adapter operation for a request from its intent and allowed operations. */
function selectOperation(
  plan: DatabaseOperationPlan,
  intent: string,
  request: ApiRequest,
): DbCrudOperation | undefined {
  const wanted = ((): DbCrudOperation => {
    switch (intent) {
      case 'create':
        return 'insert';
      case 'delete':
        return 'delete';
      case 'update':
        return 'update';
      default:
        return request.params.id === undefined ? 'select' : 'findById';
    }
  })();
  return plan.allowed.includes(wanted) ? wanted : undefined;
}

/*** Validate the request for one operation and run it against the adapter. */
async function executeAsync(
  adapter: DbAdapter,
  plan: DatabaseOperationPlan,
  operation: DbCrudOperation,
  request: ApiRequest,
): Promise<ApiHandlerResponse> {
  if (operation === 'select') return selectAsync(adapter, plan, request);
  if (Object.keys(request.query).length > 0)
    return rejected(request, 'Query parameters are not supported.');

  if (operation === 'insert') {
    const values = validateDatabaseValues(plan, request.body, 'insert');
    if (!values.ok) return rejected(request, values.message);
    const result = await adapter.insert({
      ...plan.table,
      values: materializeGeneratedDatabaseValues(plan, values.value),
    });
    return rowsResponse(plan, request, result, 201);
  }

  return executeByIdAsync(adapter, plan, operation, request);
}

/*** Run a filtered, sorted and paged select with the declared columns only. */
async function selectAsync(
  adapter: DbAdapter,
  plan: DatabaseOperationPlan,
  request: ApiRequest,
): Promise<ApiHandlerResponse> {
  const query = parseDatabaseSelectQuery(plan, request.query);
  if (!query.ok) return rejected(request, query.message);

  const result = await adapter.select({
    ...plan.table,
    columns: plan.fields.map((field) => field.name),
    filters: query.value.filters,
    sort: query.value.sort,
    ...(query.value.page ? { page: query.value.page } : {}),
  });
  return rowsResponse(plan, request, result, 200);
}

/*** Run findById, update or delete for the record addressed by the route id. */
async function executeByIdAsync(
  adapter: DbAdapter,
  plan: DatabaseOperationPlan,
  operation: 'delete' | 'findById' | 'update',
  request: ApiRequest,
): Promise<ApiHandlerResponse> {
  const id = resolveId(plan, request);
  if (!id.ok) return rejected(request, id.message);

  if (operation === 'findById') {
    const result = await adapter.findById({
      ...plan.table,
      columns: plan.fields.map((field) => field.name),
      id: id.value,
      idField: plan.idField,
    });
    if (!result.ok) return failureResponse(request);
    return result.data === null
      ? errorResponse(404, 'not_found', request.operationId)
      : { status: 200, body: { data: project(plan, result.data) } };
  }

  const filters: readonly DbFilter[] = [{ field: plan.idField, operator: 'eq', value: id.value }];
  if (operation === 'delete') {
    return affectedResponse(
      plan,
      adapter,
      request,
      await adapter.delete({ ...plan.table, filters }),
    );
  }

  const values = validateDatabaseValues(plan, request.body, 'update');
  if (!values.ok) return rejected(request, values.message);
  const result = await adapter.update({ ...plan.table, values: values.value, filters });
  return affectedResponse(plan, adapter, request, result);
}

/*** Create the caller-safe response for rejected input. */
function rejected(request: ApiRequest, message: string): ApiHandlerResponse {
  return errorResponse(400, 'invalid_input', request.operationId, message);
}

/*** Resolve the record identifier from the route parameter using the declared id field type. */
function resolveId(
  plan: DatabaseOperationPlan,
  request: ApiRequest,
): DatabaseInputResult<number | string> {
  const raw = request.params.id;
  const field = plan.fields.find((candidate) => candidate.name === plan.idField);
  if (raw === undefined || !field) return { ok: false, message: 'A record id is required.' };

  const value = coerceDatabaseFieldValue(field, raw);
  return value.ok && (typeof value.value === 'string' || typeof value.value === 'number')
    ? { ok: true, value: value.value }
    : { ok: false, message: `Record id must be a valid ${field.type}.` };
}

/*** Report a list result; insert may legitimately return no rows when `returning` is unsupported. */
function rowsResponse(
  plan: DatabaseOperationPlan,
  request: ApiRequest,
  result: DbResult<DbRecord[]>,
  status: number,
): ApiHandlerResponse {
  if (!result.ok) return failureResponse(request);
  if (status === 201 && result.data.length === 0) return { status };
  return { status, body: { data: result.data.map((row) => project(plan, row)) } };
}

/*** Report an id-targeted update or delete without claiming rows the adapter did not report. */
function affectedResponse(
  plan: DatabaseOperationPlan,
  adapter: DbAdapter,
  request: ApiRequest,
  result: DbResult<DbRecord[]>,
): ApiHandlerResponse {
  if (!result.ok) return failureResponse(request);
  // Without `returning`, the adapter cannot tell whether a row matched; only success is known.
  if (!adapter.capabilities.returning) return { status: 204 };
  const [row] = result.data;
  return row === undefined
    ? errorResponse(404, 'not_found', request.operationId)
    : { status: 200, body: { data: project(plan, row) } };
}

/*** Restrict a returned row to the declared collection fields. */
function project(plan: DatabaseOperationPlan, row: object): DbRecord {
  const declared = new Set(plan.fields.map((field) => field.name));
  return Object.fromEntries(Object.entries(row).filter(([name]) => declared.has(name)));
}

/*** Hide adapter error details from callers while preserving an honest failure status. */
function failureResponse(request: ApiRequest): ApiHandlerResponse {
  return errorResponse(500, 'database_failed', request.operationId);
}

/*** Create one deterministic error response. */
function errorResponse(
  status: number,
  code: string,
  operationId: string,
  message?: string,
): ApiHandlerResponse {
  return {
    status,
    headers: { 'content-type': 'application/json' },
    body: { error: { code, operationId, ...(message === undefined ? {} : { message }) } },
  };
}
