import { expect, test } from 'bun:test';

import type { DatabaseDataSourceConfig } from '@ankhorage/contracts/data';
import type { DbAdapter } from '@ankhorage/contracts/db';

import type { ComposeAuthorizedApiRuntimeOptions } from '../../types/api.js';
import { composeAuthorizedApiRuntime } from '../execution/composeAuthorizedApiRuntime.js';

const DATA_SOURCE = {
  id: 'main',
  kind: 'database',
  adapter: { id: 'adapter', kind: 'database' },
  endpoints: {},
  collections: {
    notes: {
      name: 'notes',
      fields: [
        { name: 'id', required: true, type: 'number' },
        { name: 'title', type: 'text' },
      ],
    },
  },
} satisfies DatabaseDataSourceConfig;

const ADAPTER = {
  capabilities: { realtime: false, returning: true, transactions: false },
} as unknown as DbAdapter;

/*** Build options whose single list operation can be patched with a deliberately wrong declaration. */
function optionsWith(
  patch: object = {},
  database: Partial<NonNullable<ComposeAuthorizedApiRuntimeOptions['database']>> = {},
): ComposeAuthorizedApiRuntimeOptions {
  return {
    definition: {
      id: 'notes-api',
      origin: 'internal',
      protocol: 'rest',
      basePath: '/api',
      endpoints: {
        notes: {
          id: 'notes',
          kind: 'database',
          operations: {
            'notes.list': {
              id: 'notes.list',
              intent: 'read',
              protocol: 'database',
              database: { dataSourceId: 'main', collection: 'notes', operations: ['select'] },
              ...patch,
            },
          },
        },
      },
    },
    context: { appId: 'app-a', projectId: 'project-a' },
    database: {
      dataSources: { main: DATA_SOURCE },
      resolveAdapter: () => ADAPTER,
      ...database,
    },
    resolveHandler: () => undefined,
    authorizeAsync: () => true,
  };
}

/*** Declare a different trusted database target for the list operation. */
function target(patch: object) {
  return {
    database: { dataSourceId: 'main', collection: 'notes', operations: ['select'], ...patch },
  };
}

test('composes a valid declaration without any owner handler', () => {
  const runtime = composeAuthorizedApiRuntime(optionsWith());

  expect(runtime.bindings.map((binding) => binding.operationId)).toEqual(['notes.list']);
});

test('fails closed without trusted data source, collection or adapter', () => {
  const { database: _database, ...withoutDatabase } = optionsWith();

  expect(() => composeAuthorizedApiRuntime(withoutDatabase)).toThrow('No database configuration');
  expect(() => composeAuthorizedApiRuntime(optionsWith({}, { dataSources: {} }))).toThrow(
    'unknown data source main',
  );
  expect(() =>
    composeAuthorizedApiRuntime(optionsWith({}, { resolveAdapter: () => undefined })),
  ).toThrow('No database adapter');
  expect(() => composeAuthorizedApiRuntime(optionsWith(target({ collection: 'missing' })))).toThrow(
    'undeclared collection missing',
  );
});

test('fails closed for inconsistent operation, schema or pagination declarations', () => {
  expect(() =>
    composeAuthorizedApiRuntime(optionsWith(target({ operations: ['insert'] }))),
  ).toThrow('do not match intent read');
  expect(() => composeAuthorizedApiRuntime(optionsWith(target({ operations: [] })))).toThrow(
    'do not match intent read',
  );
  expect(() =>
    composeAuthorizedApiRuntime(
      optionsWith({ database: { ...target({ schema: 'other' }).database }, intent: 'action' }),
    ),
  ).toThrow('do not match intent action');
  expect(() =>
    composeAuthorizedApiRuntime(optionsWith({ pagination: { kind: 'cursor' } })),
  ).toThrow('unsupported pagination kind cursor');
});

test('rejects a handler declaration for a database operation', () => {
  const options = optionsWith();

  expect(() =>
    composeAuthorizedApiRuntime({
      ...options,
      definition: {
        ...options.definition,
        handlers: { 'notes.list': { operationId: 'notes.list', capability: 'notes.list' } },
      },
    }),
  ).toThrow('must not declare a handler');
});

test('scopes adapter resolution to the composed app and project', () => {
  const scopes: string[] = [];
  composeAuthorizedApiRuntime({
    ...optionsWith(
      {},
      {
        resolveAdapter: ({ context, binding }) => {
          scopes.push(`${context.appId}:${context.projectId}:${binding.operationId}`);
          return ADAPTER;
        },
      },
    ),
  });

  expect(scopes).toEqual(['app-a:project-a:notes.list']);
});
