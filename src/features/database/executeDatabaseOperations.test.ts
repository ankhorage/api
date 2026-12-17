import { expect, test } from 'bun:test';

import type {
  DatabaseDataSourceConfig,
  InternalRestApiDefinition,
} from '@ankhorage/contracts/data';
import type { DbAdapter, DbCrudOperation, DbResult } from '@ankhorage/contracts/db';

import type { ApiRequest } from '../../types/api.js';
import { composeAuthorizedApiRuntime } from '../execution/composeAuthorizedApiRuntime.js';

const DATA_SOURCE = {
  id: 'main',
  kind: 'database',
  adapter: { id: 'adapter', kind: 'database' },
  endpoints: {},
  collections: {
    notes: {
      name: 'notes',
      schema: 'app',
      primaryKey: 'id',
      fields: [
        { name: 'id', required: true, type: 'number' },
        { name: 'title', required: true, type: 'text' },
        { defaultValue: false, name: 'done', type: 'boolean' },
        { name: 'due', type: 'datetime' },
      ],
    },
  },
} satisfies DatabaseDataSourceConfig;

/*** Build one declared database operation targeting the notes collection. */
function operation(
  id: string,
  intent: 'create' | 'delete' | 'read' | 'update',
  operations: readonly DbCrudOperation[],
  path: string,
  extra: object = {},
) {
  return {
    id,
    intent,
    protocol: 'database',
    path,
    database: { dataSourceId: 'main', collection: 'notes', operations },
    ...extra,
  };
}

const DEFINITION = {
  id: 'notes-api',
  origin: 'internal',
  protocol: 'rest',
  basePath: '/api',
  endpoints: {
    notes: {
      id: 'notes',
      kind: 'database',
      operations: {
        'notes.list': operation('notes.list', 'read', ['select'], '/notes', {
          pagination: { kind: 'limit-offset' },
        }),
        'notes.get': operation('notes.get', 'read', ['findById'], '/notes/{id}'),
        'notes.create': operation('notes.create', 'create', ['insert'], '/notes'),
        'notes.update': operation('notes.update', 'update', ['update'], '/notes/{id}'),
        'notes.delete': operation('notes.delete', 'delete', ['delete'], '/notes/{id}'),
      },
    },
  },
} satisfies InternalRestApiDefinition;

interface AdapterCall {
  readonly input: unknown;
  readonly method: DbCrudOperation;
}

/*** Create a recording adapter whose results are programmed by the test. */
function createAdapter(
  options: { result?: DbResult<never> | { data: unknown; ok: true }; returning?: boolean } = {},
) {
  const calls: AdapterCall[] = [];
  const respond = (method: DbCrudOperation, fallback: unknown) => (input: unknown) => {
    calls.push({ method, input });
    return Promise.resolve(options.result ?? { ok: true, data: fallback });
  };
  const adapter = {
    capabilities: { realtime: false, returning: options.returning ?? true, transactions: false },
    select: respond('select', [{ id: 1, title: 'a', secret: 'x' }]),
    findById: respond('findById', { id: 1, title: 'a', secret: 'x' }),
    insert: respond('insert', [{ id: 2, title: 'b' }]),
    update: respond('update', [{ id: 1, title: 'c' }]),
    delete: respond('delete', [{ id: 1, title: 'a' }]),
  } as unknown as DbAdapter;
  return { adapter, calls };
}

/*** Compose the runtime around one adapter, allowing the authorization decision to be varied. */
function compose(adapter: DbAdapter | undefined, authorize = true) {
  return composeAuthorizedApiRuntime({
    definition: DEFINITION,
    context: { appId: 'app-a', projectId: 'project-a' },
    database: {
      dataSources: { main: DATA_SOURCE },
      resolveAdapter: ({ context }) =>
        context.appId === 'app-a' && context.projectId === 'project-a' ? adapter : undefined,
    },
    resolveHandler: () => undefined,
    authorizeAsync: () => authorize,
  });
}

/*** Create one normalized API request. */
function request(operationId: string, overrides: Partial<ApiRequest> = {}): ApiRequest {
  const method = operationId.endsWith('.create')
    ? 'POST'
    : operationId.endsWith('.update')
      ? 'PATCH'
      : operationId.endsWith('.delete')
        ? 'DELETE'
        : 'GET';
  return {
    operationId,
    method,
    params: {},
    query: {},
    headers: {},
    ...overrides,
  };
}

test('selects with declared filters, sorting and pagination from the existing contracts', async () => {
  const { adapter, calls } = createAdapter();
  const response = await compose(adapter).dispatchAsync(
    request('notes.list', {
      query: {
        'filter[done]': 'false',
        'filter[id][in]': '1,2',
        'filter[title][startsWith]': 'a',
        limit: '5',
        offset: '10',
        sort: 'title,-id',
      },
    }),
  );

  expect(response.status).toBe(200);
  // Undeclared columns never leave the API even when the adapter returns them.
  expect(response.body).toEqual({ data: [{ id: 1, title: 'a' }] });
  expect(calls).toEqual([
    {
      method: 'select',
      input: {
        table: 'notes',
        schema: 'app',
        columns: ['id', 'title', 'done', 'due'],
        filters: [
          { field: 'done', operator: 'eq', value: false },
          { field: 'id', operator: 'in', value: [1, 2] },
          { field: 'title', operator: 'startsWith', value: 'a' },
        ],
        sort: [
          { direction: 'asc', field: 'title' },
          { direction: 'desc', field: 'id' },
        ],
        page: { limit: 5, offset: 10 },
      },
    },
  ]);
});

test('rejects undeclared filter fields, operators, sort fields and paging parameters', async () => {
  const { adapter, calls } = createAdapter();
  const runtime = compose(adapter);
  const invalidQueries = [
    { 'filter[secret]': 'x' },
    { 'filter[title][regex]': 'x' },
    { 'filter[done][contains]': 'x' },
    { sort: 'secret' },
    { limit: '0' },
    { page: '2' },
  ];

  for (const query of invalidQueries) {
    const response = await runtime.dispatchAsync(request('notes.list', { query }));
    expect(response.status).toBe(400);
  }
  expect(calls).toEqual([]);
});

test('finds a record by id and reports a missing record truthfully', async () => {
  const found = createAdapter();
  const ok = await compose(found.adapter).dispatchAsync(
    request('notes.get', { params: { id: '1' } }),
  );
  expect(ok.body).toEqual({ data: { id: 1, title: 'a' } });
  expect(found.calls[0]).toEqual({
    method: 'findById',
    input: {
      table: 'notes',
      schema: 'app',
      columns: ['id', 'title', 'done', 'due'],
      id: 1,
      idField: 'id',
    },
  });

  const missing = createAdapter({ result: { data: null, ok: true } });
  const absent = await compose(missing.adapter).dispatchAsync(
    request('notes.get', { params: { id: '9' } }),
  );
  expect(absent.status).toBe(404);

  const badId = await compose(found.adapter).dispatchAsync(
    request('notes.get', { params: { id: 'abc' } }),
  );
  expect(badId.status).toBe(400);
});

test('inserts validated records, including lists, and rejects invalid bodies', async () => {
  const { adapter, calls } = createAdapter();
  const runtime = compose(adapter);

  const single = await runtime.dispatchAsync(
    request('notes.create', { body: { due: '2026-12-17T10:00:00Z', id: 2, title: 'b' } }),
  );
  expect(single.status).toBe(201);
  expect(single.body).toEqual({ data: [{ id: 2, title: 'b' }] });

  const batch = await runtime.dispatchAsync(
    request('notes.create', {
      body: [
        { id: 3, title: 'c' },
        { id: 4, title: 'd' },
      ],
    }),
  );
  expect(batch.status).toBe(201);
  expect(calls.map((call) => call.method)).toEqual(['insert', 'insert']);

  const invalidBodies: unknown[] = [
    undefined,
    [],
    { title: 'missing id' },
    { id: 1, title: null },
    { id: 1, title: 5 },
    { id: 1, secret: 'undeclared', title: 'x' },
    { due: 'not a date', id: 1, title: 'x' },
    [{ id: 1, title: 'ok' }, { id: 2 }],
  ];
  for (const body of invalidBodies) {
    const response = await runtime.dispatchAsync(request('notes.create', { body }));
    expect(response.status).toBe(400);
  }
  expect(calls).toHaveLength(2);
});

test('updates and deletes only by id and never mutates the identifier', async () => {
  const { adapter, calls } = createAdapter();
  const runtime = compose(adapter);

  const updated = await runtime.dispatchAsync(
    request('notes.update', { params: { id: '1' }, body: { title: 'c' } }),
  );
  expect(updated.status).toBe(200);
  expect(updated.body).toEqual({ data: { id: 1, title: 'c' } });
  expect(calls[0]).toEqual({
    method: 'update',
    input: {
      table: 'notes',
      schema: 'app',
      values: { title: 'c' },
      filters: [{ field: 'id', operator: 'eq', value: 1 }],
    },
  });

  const deleted = await runtime.dispatchAsync(request('notes.delete', { params: { id: '1' } }));
  expect(deleted.status).toBe(200);
  expect(calls[1]?.input).toEqual({
    table: 'notes',
    schema: 'app',
    filters: [{ field: 'id', operator: 'eq', value: 1 }],
  });

  for (const response of [
    await runtime.dispatchAsync(request('notes.update', { body: { title: 'x' } })),
    await runtime.dispatchAsync(request('notes.update', { params: { id: '1' }, body: {} })),
    await runtime.dispatchAsync(request('notes.update', { params: { id: '1' }, body: { id: 5 } })),
    await runtime.dispatchAsync(request('notes.delete')),
    await runtime.dispatchAsync(
      request('notes.delete', { params: { id: '1' }, query: { 'filter[id]': '1' } }),
    ),
  ]) {
    expect(response.status).toBe(400);
  }
  expect(calls).toHaveLength(2);
});

test('reports adapter results truthfully for failures, empty matches and missing returning support', async () => {
  const failing = createAdapter({
    result: { ok: false, error: { code: 'constraint', message: 'duplicate key secret detail' } },
  });
  const failed = await compose(failing.adapter).dispatchAsync(
    request('notes.create', { body: { id: 1, title: 'a' } }),
  );
  expect(failed.status).toBe(500);
  expect(JSON.stringify(failed.body)).not.toContain('secret detail');

  const empty = createAdapter({ result: { ok: true, data: [] } });
  const noMatch = await compose(empty.adapter).dispatchAsync(
    request('notes.delete', { params: { id: '1' } }),
  );
  expect(noMatch.status).toBe(404);

  const withoutReturning = createAdapter({ returning: false, result: { ok: true, data: [] } });
  const runtime = compose(withoutReturning.adapter);
  const deleted = await runtime.dispatchAsync(request('notes.delete', { params: { id: '1' } }));
  expect(deleted.status).toBe(204);
  expect(deleted.body).toBeUndefined();
  const created = await runtime.dispatchAsync(
    request('notes.create', { body: { id: 1, title: 'a' } }),
  );
  expect(created.status).toBe(201);
  expect(created.body).toBeUndefined();
});

test('keeps authorization in front of every database operation', async () => {
  const { adapter, calls } = createAdapter();
  const response = await compose(adapter, false).dispatchAsync(
    request('notes.delete', { params: { id: '1' } }),
  );

  expect(response.status).toBe(403);
  expect(calls).toEqual([]);
});
