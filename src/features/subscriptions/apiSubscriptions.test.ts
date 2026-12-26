import { expect, test } from 'bun:test';

import type { InternalRestApiDefinition } from '@ankhorage/contracts/data';
import { CAPABILITIES } from '@ankhorage/projects/capabilities';

import type {
  ApiInvalidation,
  ApiInvalidationSource,
  ApiRequest,
  ApiSubscriptionResult,
} from '../../types/api.js';
import { composeAuthorizedApiRuntime } from '../execution/composeAuthorizedApiRuntime.js';
import { createApiRuntime } from '../execution/createApiRuntime.js';

const DEFINITION = {
  id: 'projects',
  origin: 'internal',
  protocol: 'rest',
  basePath: '/api',
  endpoints: {
    projects: {
      id: 'projects',
      kind: 'http',
      operations: {
        'projects.read': { id: 'projects.read', protocol: 'http', intent: 'read' },
        'projects.create': { id: 'projects.create', protocol: 'http', intent: 'create' },
      },
    },
  },
  handlers: {
    'projects.read': { operationId: 'projects.read', capability: 'projects.read' },
    'projects.create': { operationId: 'projects.create', capability: 'projects.create' },
  },
} satisfies InternalRestApiDefinition;

const REQUEST: ApiRequest = {
  operationId: 'projects.invalidations',
  method: 'GET',
  headers: { authorization: 'token' },
  params: {},
  query: {},
};

test('rejects unknown, prototype-named, unresolved and failing subscriptions', async () => {
  const runtime = createApiRuntime({
    definition: DEFINITION,
    handlers: {},
    subscriptions: {
      denied: () => Promise.resolve(undefined),
      broken: () => Promise.reject(new Error('secret host detail')),
    },
  });
  const rejections = await Promise.all(
    ['missing', 'constructor', 'denied', 'broken'].map((operationId) =>
      runtime.subscribeAsync({ request: { ...REQUEST, operationId }, listener: () => undefined }),
    ),
  );

  expect(rejections.map(readCode)).toEqual([
    [404, 'subscription_not_found'],
    [404, 'subscription_not_found'],
    [403, 'forbidden'],
    [500, 'subscription_failed'],
  ]);
  expect(JSON.stringify(rejections)).not.toContain('secret host detail');
});

test('delivers only permitted read capability names and re-authorizes each delivery', async () => {
  const host = createSource();
  const received: ApiInvalidation[] = [];
  const grants = new Set(['projects.read', 'projects.create']);
  const runtime = composeWith(host.source, grants);
  await runtime.subscribeAsync({
    request: REQUEST,
    listener: (value) => received.push(value),
  });

  const leaking = { capabilities: ['projects.read', 'projects.create', 'other'], record: 'row' };
  await host.emitAsync(leaking);
  grants.delete('projects.read');
  await host.emitAsync({ capabilities: ['projects.read'] });

  expect(received).toEqual([{ capabilities: ['projects.read'] }]);
});

test('denies before resolving the host source without a permitted read', async () => {
  const host = createSource();
  const runtime = composeWith(host.source, new Set(['projects.create']));
  const result = await runtime.subscribeAsync({ request: REQUEST, listener: () => undefined });

  expect(readCode(result)).toEqual([403, 'forbidden']);
  expect(host.resolved()).toBe(0);
});

test('removes the source listener once on disposal and on disconnect', async () => {
  const host = createSource();
  const received: ApiInvalidation[] = [];
  const runtime = composeWith(host.source, new Set(['projects.read']));
  const disconnect = new AbortController();
  const input = {
    request: REQUEST,
    listener: (value: ApiInvalidation) => received.push(value),
  };
  const disposed = await runtime.subscribeAsync(input);
  await runtime.subscribeAsync({ ...input, signal: disconnect.signal });
  expect(host.size()).toBe(2);

  if (disposed.status !== 'subscribed') throw new Error('Expected a subscription.');
  disposed.dispose();
  disposed.dispose();
  disconnect.abort();
  await host.emitAsync({ capabilities: ['projects.read'] });
  await runtime.subscribeAsync({ ...input, signal: disconnect.signal });

  expect(host.size()).toBe(0);
  expect(host.removed()).toBe(2);
  expect(received).toEqual([]);
});

test('keeps operation dispatch separate and rejects unusable registrations', async () => {
  const runtime = composeWith(createSource().source, new Set(['projects.read']));
  const response = await runtime.dispatchAsync(REQUEST);

  expect(response.status).toBe(404);
  expect(() =>
    composeAuthorizedApiRuntime({
      definition: { ...DEFINITION, endpoints: {}, handlers: {} },
      context: { appId: 'app-a', projectId: 'project-a' },
      resolveHandler: () => undefined,
      authorizeAsync: () => true,
      subscriptions: { 'projects.invalidations': () => Promise.resolve(undefined) },
    }),
  ).toThrow('API subscriptions require at least one declared read capability.');
});

/*** Compose the catalog-backed definition with one host source and mutable read grants. */
function composeWith(
  resolveSource: () => Promise<ApiInvalidationSource>,
  grants: ReadonlySet<string>,
) {
  return composeAuthorizedApiRuntime({
    definition: DEFINITION,
    context: { appId: 'app-a', projectId: 'project-a' },
    resolveHandler: ({ binding, declaration }) => {
      const capability = CAPABILITIES.find(({ id }) => id === declaration.capability);
      if (!capability) throw new Error(`Missing capability ${declaration.capability}.`);
      return {
        capability,
        approval: {
          operationId: binding.operationId,
          intent: binding.operation.intent,
          method: binding.method,
          capabilityId: capability.id,
          owner: capability.owner,
          scope: { appId: 'app-a', projectId: 'project-a' },
        },
        handler: () => ({}),
      };
    },
    authorizeAsync: ({ binding, request }) =>
      request.headers.authorization === 'token' && grants.has(binding.operationId),
    subscriptions: { 'projects.invalidations': resolveSource },
  });
}

/*** Model a trusted host source and observe its listeners. */
function createSource() {
  const listeners = new Set<(invalidation: ApiInvalidation) => void>();
  const resolutions: true[] = [];
  const removals: true[] = [];
  return {
    source: (): Promise<ApiInvalidationSource> => {
      resolutions.push(true);
      return Promise.resolve({
        subscribe: (listener) => {
          /*** Keep every registration distinct even when listeners are equal. */
          const registered = (invalidation: ApiInvalidation): void => listener(invalidation);
          listeners.add(registered);
          return () => {
            removals.push(true);
            listeners.delete(registered);
          };
        },
      });
    },
    emitAsync: async (invalidation: ApiInvalidation): Promise<void> => {
      listeners.forEach((listener) => listener(invalidation));
      await Bun.sleep(0);
    },
    resolved: () => resolutions.length,
    size: () => listeners.size,
    removed: () => removals.length,
  };
}

/*** Read the status and code of one rejected subscription. */
function readCode(result: ApiSubscriptionResult): readonly [number, string] | undefined {
  if (result.status !== 'rejected') return undefined;
  const { error } = result.response.body as { readonly error: { readonly code: string } };
  return [result.response.status, error.code];
}
