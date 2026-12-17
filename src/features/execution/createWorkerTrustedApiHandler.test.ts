import { expect, test } from 'bun:test';

import { createWorkerTrustedApiHandler } from '../../api.js';
import type { CreateWorkerTrustedApiHandlerOptions } from '../../types/worker.js';

const url = 'https://app.invalid/api/runtime/external/registry/companies/search';
const scope = { appId: 'app', environment: 'local', projectId: 'project' };

test('requires a persistent budget before external execution', async () => {
  const { requestBudget: _requestBudget, ...broker } = options().broker;
  const handler = createWorkerTrustedApiHandler({ ...options(), broker });
  expect((await handler(request())).status).toBe(503);
});

test('rejects exhausted budget before credentials or execution', async () => {
  const handler = createWorkerTrustedApiHandler({
    ...options(),
    broker: {
      ...options().broker,
      requestBudget: { reserveAsync: () => Promise.resolve(undefined) },
      resolveCredentialsAsync: () => {
        throw new Error('must not resolve');
      },
      executeOperationAsync: () => {
        throw new Error('must not execute');
      },
    },
  });
  expect((await handler(request())).status).toBe(429);
});

test('holds the reservation through execution and passes its abort signal', async () => {
  const calls: string[] = [];
  const { signal } = new AbortController();
  const handler = createWorkerTrustedApiHandler({
    ...options(),
    broker: {
      ...options().broker,
      requestBudget: {
        reserveAsync: (input) => {
          expect(input.scope).toEqual(scope);
          calls.push('reserve');
          return Promise.resolve({
            signal,
            releaseAsync: () => {
              calls.push('release');
              return Promise.resolve();
            },
          });
        },
      },
      resolveCredentialsAsync: () => {
        calls.push('credentials');
        return { values: {} };
      },
      executeOperationAsync: (input) => {
        expect(input.signal).toBe(signal);
        calls.push('execute');
        return { status: 200, publicBody: { ok: true } };
      },
    },
  });
  expect((await handler(request())).status).toBe(200);
  expect(calls).toEqual(['reserve', 'credentials', 'execute', 'release']);
});

test('rejects caller-supplied target and unauthenticated requests', async () => {
  const handler = createWorkerTrustedApiHandler(options());
  expect((await handler(request({ input: {}, upstreamUrl: 'https://bad.invalid' }))).status).toBe(
    400,
  );
  const unauthenticated = createWorkerTrustedApiHandler({
    ...options(),
    authenticateCallerAsync: () => Promise.resolve(undefined),
  });
  expect((await unauthenticated(request())).status).toBe(401);
});

/*** Construct an authorized deterministic request with no external transport. */
function request(body: unknown = { input: {} }): Request {
  return new Request(url, { method: 'POST', body: JSON.stringify(body) });
}

/*** Construct a host-owned configuration for transport and budget tests. */
function options(): CreateWorkerTrustedApiHandlerOptions {
  return {
    scope,
    authenticateCallerAsync: () => Promise.resolve({ subject: 'verified' }),
    broker: {
      authorizeAsync: () => true,
      resolveOperationAsync: () => ({
        operation: {
          apiId: 'registry',
          credentialsRequired: true,
          endpointId: 'companies',
          operationId: 'search',
        },
        executionContext: undefined,
      }),
      validateInputAsync: ({ input }) => input,
      resolveCredentialsAsync: () => ({ values: {} }),
      executeOperationAsync: () => ({ status: 204 }),
      requestBudget: {
        reserveAsync: () =>
          Promise.resolve({
            signal: new AbortController().signal,
            releaseAsync: () => Promise.resolve(),
          }),
      },
    },
  };
}
