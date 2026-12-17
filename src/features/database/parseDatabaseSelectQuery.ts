import type {
  DbFieldDefinition,
  DbFilter,
  DbFilterOperator,
  DbPage,
  DbSort,
} from '@ankhorage/contracts/db';

import type { ApiRequest } from '../../types/api.js';
import type { DatabaseInputResult, DatabaseOperationPlan } from '../../types/database.js';

import { coerceDatabaseFieldValue } from './coerceDatabaseFieldValue.js';
import { collectDatabaseInputResults } from './collectDatabaseInputResults.js';

type RequestQuery = ApiRequest['query'];

interface ParsedSelectQuery {
  readonly filters: readonly DbFilter[];
  readonly sort: readonly DbSort[];
  readonly page?: DbPage;
}

const FILTER_KEY = /^filter\[([^\]]+)\](?:\[([^\]]+)\])?$/;
const OPERATORS: readonly DbFilterOperator[] = [
  'contains',
  'endsWith',
  'eq',
  'gt',
  'gte',
  'in',
  'lt',
  'lte',
  'neq',
  'startsWith',
];

/***
 * Translate request query parameters into the existing `DbFilter`, `DbSort` and `DbPage` contracts.
 *
 * Filters use `filter[field]=value` (equality) or `filter[field][operator]=value`, sorting uses
 * `sort=field,-other`, and paging uses the limit/offset parameter names declared by the operation.
 * Only declared fields and declared parameters are accepted.
 */
export function parseDatabaseSelectQuery(
  plan: DatabaseOperationPlan,
  query: RequestQuery,
): DatabaseInputResult<ParsedSelectQuery> {
  const entries = Object.entries(query);
  const pagingKeys = plan.paging ? [plan.paging.limitParameter, plan.paging.offsetParameter] : [];
  const unsupported = entries.find(
    ([key]) => !FILTER_KEY.test(key) && key !== 'sort' && !pagingKeys.includes(key),
  );
  if (unsupported) return invalid(`Unsupported query parameter ${unsupported[0]}.`);

  const filters = collectDatabaseInputResults(
    entries.flatMap(([key, value]) =>
      FILTER_KEY.test(key) ? [parseFilter(plan, key, value)] : [],
    ),
  );
  if (!filters.ok) return filters;
  const sort = parseSort(plan, query.sort);
  if (!sort.ok) return sort;
  const page = parsePage(plan, query);
  if (!page.ok) return page;

  return {
    ok: true,
    value: {
      filters: filters.value,
      sort: sort.value,
      ...(page.value ? { page: page.value } : {}),
    },
  };
}

/*** Parse one `filter[field][operator]` entry against its declared field. */
function parseFilter(
  plan: DatabaseOperationPlan,
  key: string,
  raw: readonly string[] | string | undefined,
): DatabaseInputResult<DbFilter> {
  const match = FILTER_KEY.exec(key);
  const fieldName = match?.[1] ?? '';
  const operator = match?.[2] ?? 'eq';
  const field = plan.fields.find((candidate) => candidate.name === fieldName);
  if (!field) return invalid(`Filter field ${fieldName} is not declared for this collection.`);
  if (!isOperator(operator)) return invalid(`Filter operator ${operator} is not supported.`);
  const unsupported = describeUnsupportedFilter(field, operator);
  if (unsupported) return invalid(unsupported);

  const rawValues = operator === 'in' ? toList(raw) : toSingle(raw);
  if (rawValues === undefined) return invalid(`Filter ${key} requires exactly one value.`);

  const values = collectDatabaseInputResults(
    rawValues.map((entry) => coerceDatabaseFieldValue(field, entry)),
  );
  if (!values.ok) return values;

  return {
    ok: true,
    value: {
      field: fieldName,
      operator,
      value: operator === 'in' ? values.value : values.value[0],
    },
  };
}

/*** Explain why an operator cannot be applied to a declared field, if it cannot. */
function describeUnsupportedFilter(
  field: DbFieldDefinition,
  operator: DbFilterOperator,
): string | undefined {
  if (field.type === 'json') return `Field ${field.name} cannot be used in a filter.`;
  if (isTextOperator(operator) && field.type !== 'text') {
    return `Operator ${operator} requires a text field.`;
  }
  if (isOrderOperator(operator) && field.type === 'boolean') {
    return `Operator ${operator} cannot be applied to boolean field ${field.name}.`;
  }
  return undefined;
}

/*** Parse the comma separated sort list; a leading minus selects descending order. */
function parseSort(
  plan: DatabaseOperationPlan,
  raw: readonly string[] | string | undefined,
): DatabaseInputResult<readonly DbSort[]> {
  if (raw === undefined) return { ok: true, value: [] };
  if (typeof raw !== 'string') return invalid('Sort must be given exactly once.');

  return collectDatabaseInputResults(
    raw.split(',').map((term): DatabaseInputResult<DbSort> => {
      const direction = term.startsWith('-') ? 'desc' : 'asc';
      const field = term.replace(/^-/, '');
      const declared = plan.fields.find((candidate) => candidate.name === field);
      if (!declared || declared.type === 'json') {
        return invalid(`Sort field ${field} is not declared for this collection.`);
      }
      return { ok: true, value: { field, direction } };
    }),
  );
}

/*** Parse limit and offset using the parameter names declared by the operation. */
function parsePage(
  plan: DatabaseOperationPlan,
  query: RequestQuery,
): DatabaseInputResult<DbPage | undefined> {
  if (!plan.paging) return { ok: true, value: undefined };

  const limit = parseCount(query[plan.paging.limitParameter], plan.paging.limitParameter, 1);
  if (!limit.ok) return limit;
  const offset = parseCount(query[plan.paging.offsetParameter], plan.paging.offsetParameter, 0);
  if (!offset.ok) return offset;
  if (limit.value === undefined && offset.value === undefined)
    return { ok: true, value: undefined };

  return {
    ok: true,
    value: {
      ...(limit.value === undefined ? {} : { limit: limit.value }),
      ...(offset.value === undefined ? {} : { offset: offset.value }),
    },
  };
}

/*** Parse one optional integer query parameter with a lower bound. */
function parseCount(
  raw: readonly string[] | string | undefined,
  name: string,
  minimum: number,
): DatabaseInputResult<number | undefined> {
  if (raw === undefined) return { ok: true, value: undefined };
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  return Number.isSafeInteger(value) && value >= minimum
    ? { ok: true, value }
    : invalid(`Query parameter ${name} must be an integer of at least ${minimum}.`);
}

/*** Narrow a string to a supported filter operator. */
function isOperator(value: string): value is DbFilterOperator {
  return OPERATORS.some((operator) => operator === value);
}

/*** Identify operators that only make sense for text. */
function isTextOperator(operator: DbFilterOperator): boolean {
  return operator === 'contains' || operator === 'startsWith' || operator === 'endsWith';
}

/*** Identify operators that compare ordering. */
function isOrderOperator(operator: DbFilterOperator): boolean {
  return operator === 'gt' || operator === 'gte' || operator === 'lt' || operator === 'lte';
}

/*** Read a parameter that must carry exactly one value. */
function toSingle(raw: readonly string[] | string | undefined): readonly string[] | undefined {
  return typeof raw === 'string' ? [raw] : undefined;
}

/*** Read a parameter carrying a comma separated list or repeated values. */
function toList(raw: readonly string[] | string | undefined): readonly string[] | undefined {
  if (raw === undefined) return undefined;
  const values = typeof raw === 'string' ? raw.split(',') : raw;
  return values.length > 0 ? values : undefined;
}

/*** Create one deterministic query validation failure. */
function invalid(message: string): { readonly message: string; readonly ok: false } {
  return { ok: false, message };
}
