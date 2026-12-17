import { expect, test } from 'bun:test';

import type {
  DatabaseDataSourceConfig,
  InternalRestApiDefinition,
} from '@ankhorage/contracts/data';
import type { DbAdapter } from '@ankhorage/contracts/db';

import type { ApiRequest } from '../../types/api.js';
import { composeAuthorizedApiRuntime } from '../execution/composeAuthorizedApiRuntime.js';

import { matchesDataSchema } from './matchesDataSchema.js';

const DATA_SOURCE = {
  id: 'main',
  kind: 'database',
  adapter: { id: 'adapter', kind: 'database' },
  endpoints: {},
  collections: {
    tasks: {
      name: 'tasks',
      primaryKey: 'id',
      fields: [
        { name: 'id', type: 'number' },
        { name: 'status', type: 'text' },
        { name: 'title', type: 'text' },
      ],
    },
  },
} satisfies DatabaseDataSourceConfig;

const STATUS_SCHEMA = {
  type: 'object',
  properties: { status: { type: 'string', enum: ['open', 'done'] } },
  additionalProperties: false,
} as const;

/*** Build one definition whose create and update operations declare request schemas. */
function definition(requestUpdate: object): InternalRestApiDefinition {
  const target = (operations: readonly string[]) => ({
    dataSourceId: 'main',
    collection: 'tasks',
    operations,
  });
  return {
    id: 'tasks-api',
    origin: 'internal',
    protocol: 'rest',
    basePath: '/api',
    schemas: { status: STATUS_SCHEMA },
    endpoints: {
      tasks: {
        id: 'tasks',
        kind: 'database',
        operations: {
          'tasks.create': {
            id: 'tasks.create',
            intent: 'create',
            protocol: 'database',
            path: '/tasks',
            database: target(['insert']),
            request: { schema: STATUS_SCHEMA },
          },
          'tasks.update': {
            id: 'tasks.update',
            intent: 'update',
            protocol: 'database',
            path: '/tasks/{id}',
            database: target(['update']),
            request: requestUpdate,
          },
        },
      },
    },
  } as InternalRestApiDefinition;
}

/*** Compose the runtime with a recording adapter. */
function compose(requestUpdate: object) {
  const calls: string[] = [];
  const adapter = {
    capabilities: { realtime: false, returning: true, transactions: false },
    insert: () => {
      calls.push('insert');
      return Promise.resolve({ ok: true, data: [{ id: 1, status: 'open' }] });
    },
    update: () => {
      calls.push('update');
      return Promise.resolve({ ok: true, data: [{ id: 1, status: 'done' }] });
    },
  } as unknown as DbAdapter;
  const runtime = composeAuthorizedApiRuntime({
    definition: definition(requestUpdate),
    context: { appId: 'app', projectId: 'project' },
    database: { dataSources: { main: DATA_SOURCE }, resolveAdapter: () => adapter },
    resolveHandler: () => undefined,
    authorizeAsync: () => true,
  });
  return { calls, runtime };
}

/*** Create one normalized API request. */
function request(operationId: string, body: unknown): ApiRequest {
  return {
    operationId,
    method: operationId.endsWith('.create') ? 'POST' : 'PATCH',
    params: { id: '1' },
    query: {},
    headers: {},
    body,
  };
}

test('rejects values outside a declared enum even when the field type matches', async () => {
  const { calls, runtime } = compose({ schemaRef: { id: 'status' } });
  const response = await runtime.dispatchAsync(request('tasks.create', { status: 'archived' }));
  expect(response.status).toBe(400);
  expect(calls).toEqual([]);
});

test('rejects fields that the declared request schema excludes although the collection declares them', async () => {
  const { calls, runtime } = compose({ schemaRef: { id: 'status' } });
  const response = await runtime.dispatchAsync(request('tasks.update', { title: 'x' }));
  expect(response.status).toBe(400);
  expect(calls).toEqual([]);
});

test('executes requests that satisfy both the request schema and the collection fields', async () => {
  const { calls, runtime } = compose({ schemaRef: { id: 'status' } });
  expect((await runtime.dispatchAsync(request('tasks.create', { status: 'open' }))).status).toBe(
    201,
  );
  expect((await runtime.dispatchAsync(request('tasks.update', { status: 'done' }))).status).toBe(
    200,
  );
  expect(calls).toEqual(['insert', 'update']);
});

test('still rejects collection violations that the request schema permits', async () => {
  const { runtime } = compose({ schema: { type: 'object' } });
  const response = await runtime.dispatchAsync(request('tasks.update', { status: 5 }));
  expect(response.status).toBe(400);
});

test('refuses an unknown request schema reference before exposing the runtime', () => {
  expect(() => compose({ schemaRef: { id: 'missing' } })).toThrow(/unknown request schema/u);
});

test('matches declared types, required names, composition and nullability', () => {
  const schema = {
    type: 'object',
    required: ['count'],
    properties: { count: { type: 'integer' }, note: { nullable: true, type: 'string' } },
    oneOf: [{ properties: { count: { const: 1 } } }, { properties: { count: { const: 2 } } }],
  } as const;
  expect(matchesDataSchema({ count: 1, note: null }, schema, undefined)).toBe(true);
  expect(matchesDataSchema({ count: 3 }, schema, undefined)).toBe(false);
  expect(matchesDataSchema({ count: 1.5 }, schema, undefined)).toBe(false);
  expect(matchesDataSchema({}, schema, undefined)).toBe(false);
  expect(matchesDataSchema({ count: 1 }, { ref: { id: 'none' } }, undefined)).toBe(false);
});
