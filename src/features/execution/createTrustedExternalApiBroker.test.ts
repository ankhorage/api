import { expect, test } from 'bun:test';

import type {
  CreateTrustedExternalApiBrokerOptions,
  TrustedExternalApiBrokerContext,
  TrustedExternalApiBrokerRequest,
  TrustedExternalApiOperation,
  TrustedExternalApiResolvedOperation,
} from '../../types/api.js';

import { createTrustedExternalApiBroker } from './createTrustedExternalApiBroker.js';

const CONTEXT: TrustedExternalApiBrokerContext = {
  caller: { subject: 'caller-a' },
  scope: { appId: 'app-a', environment: 'production', projectId: 'project-a' },
};

const REQUEST: TrustedExternalApiBrokerRequest = {
  apiId: 'zefix',
  endpointId: 'companies',
  operationId: 'search',
  input: { query: 'Ankhorage' },
};

test('executes a server-resolved authorized operation without exposing credentials', async () => {
  const calls: string[] = [];
  const broker = createTrustedExternalApiBroker(
    createOptions({
      authorizeAsync: () => {
        calls.push('authorize');
        return true;
      },
      resolveOperationAsync: () => {
        calls.push('operation');
        return resolvedOperation();
      },
      validateInputAsync: ({ input }) => {
        calls.push('validate');
        return input;
      },
      resolveCredentialsAsync: () => {
        calls.push('credentials');
        return { values: { authorization: 'Basic secret' } };
      },
      executeOperationAsync: ({ credentials }) => {
        calls.push(`execute:${credentials?.values.authorization}`);
        return { status: 200, publicBody: { companies: [] } };
      },
    }),
  );

  expect(await broker.executeAsync({ context: CONTEXT, request: REQUEST })).toEqual({
    status: 200,
    headers: {},
    body: { companies: [] },
  });
  expect(calls).toEqual([
    'authorize',
    'operation',
    'validate',
    'credentials',
    'execute:Basic secret',
  ]);
});

test('keeps concurrent caller credentials isolated from each other and public responses', async () => {
  const credentialValues: string[] = [];
  const secondCaller = { subject: 'caller-b' };
  const broker = createTrustedExternalApiBroker(
    createOptions({
      resolveCredentialsAsync: ({ caller }) => {
        return {
          values: {
            authorization: caller === CONTEXT.caller ? 'caller-a-secret' : 'caller-b-secret',
          },
        };
      },
      executeOperationAsync: ({ credentials }) => {
        const authorization = credentials?.values.authorization;
        if (authorization === undefined) throw new Error('Missing caller credential.');
        credentialValues.push(authorization);
        return { status: 200, publicBody: { authorized: true } };
      },
    }),
  );

  const responses = await Promise.all([
    broker.executeAsync({ context: CONTEXT, request: REQUEST }),
    broker.executeAsync({
      context: { ...CONTEXT, caller: secondCaller },
      request: REQUEST,
    }),
  ]);

  expect(credentialValues.sort()).toEqual(['caller-a-secret', 'caller-b-secret']);
  expect(responses).toEqual([
    { status: 200, headers: {}, body: { authorized: true } },
    { status: 200, headers: {}, body: { authorized: true } },
  ]);
  expect(JSON.stringify(responses)).not.toContain('secret');
});

test('preserves the opaque server-resolved execution context through credential resolution and execution', async () => {
  const executionContext: TrustedExecutionContext = {
    credentialReference: 'vault://project-a/zefix',
    projectId: 'project-a',
  };
  const resolved: TrustedExternalApiResolvedOperation<TrustedExecutionContext> = {
    operation: operation(),
    executionContext,
  };
  const broker = createTrustedExternalApiBroker<TrustedExecutionContext>({
    authorizeAsync: () => true,
    resolveOperationAsync: () => resolved,
    validateInputAsync: ({ input, operation: trustedOperation }) => {
      expect(trustedOperation).toBe(resolved.operation);
      return input;
    },
    resolveCredentialsAsync: ({ executionContext: trustedExecutionContext }) => {
      expect(trustedExecutionContext).toBe(executionContext);
      return { values: { authorization: 'server-only-secret' } };
    },
    executeOperationAsync: ({ executionContext: trustedExecutionContext, credentials }) => {
      expect(trustedExecutionContext).toBe(executionContext);
      expect(credentials?.values.authorization).toBe('server-only-secret');
      return { status: 204 };
    },
  });

  expect(
    await broker.executeAsync({ context: CONTEXT, request: requestWithExecutionContext() }),
  ).toEqual({
    status: 204,
    headers: {},
  });
});

test('denies before resolving secrets or executing network work', async () => {
  const calls: string[] = [];
  const broker = createTrustedExternalApiBroker(
    createOptions({
      authorizeAsync: () => {
        calls.push('authorize');
        return false;
      },
      resolveOperationAsync: () => {
        calls.push('operation');
        return resolvedOperation();
      },
      resolveCredentialsAsync: () => {
        calls.push('credentials');
        return { values: {} };
      },
      executeOperationAsync: () => {
        calls.push('execute');
        return { status: 200 };
      },
    }),
  );

  expect(await broker.executeAsync({ context: CONTEXT, request: REQUEST })).toEqual(
    errorResponse(403, 'forbidden'),
  );
  expect(calls).toEqual(['authorize']);
});

test('rejects a resolved binding whose operation identity does not exactly match the request', async () => {
  const broker = createTrustedExternalApiBroker({
    authorizeAsync: () => true,
    resolveOperationAsync: () => ({
      operation: { ...operation(), operationId: 'different-operation' },
      executionContext: { credentialReference: 'vault://project-a/other' },
    }),
    validateInputAsync: () => {
      throw new Error('must not validate');
    },
    resolveCredentialsAsync: () => {
      throw new Error('must not resolve credentials');
    },
    executeOperationAsync: () => {
      throw new Error('must not execute');
    },
  });

  expect(await broker.executeAsync({ context: CONTEXT, request: REQUEST })).toEqual(
    errorResponse(404, 'operation_not_found'),
  );
});

test('fails closed for an invalid scope, unknown operation, or caller-supplied target', async () => {
  const calls: string[] = [];
  const broker = createTrustedExternalApiBroker(
    createOptions({
      authorizeAsync: () => {
        calls.push('authorize');
        return true;
      },
      resolveOperationAsync: () => undefined,
    }),
  );

  expect(
    await broker.executeAsync({
      context: { ...CONTEXT, scope: { ...CONTEXT.scope, projectId: '' } },
      request: REQUEST,
    }),
  ).toEqual(errorResponse(403, 'forbidden'));
  expect(calls).toEqual([]);
  expect(await broker.executeAsync({ context: CONTEXT, request: REQUEST })).toEqual(
    errorResponse(404, 'operation_not_found'),
  );
  expect(
    await broker.executeAsync({
      context: CONTEXT,
      request: requestWithUpstreamUrl(),
    }),
  ).toEqual(errorResponse(403, 'forbidden'));
});

test('does not execute when required credentials are unavailable', async () => {
  let executed = false;
  const broker = createTrustedExternalApiBroker(
    createOptions({
      resolveCredentialsAsync: () => undefined,
      executeOperationAsync: () => {
        executed = true;
        return { status: 200 };
      },
    }),
  );

  expect(await broker.executeAsync({ context: CONTEXT, request: REQUEST })).toEqual(
    errorResponse(424, 'credential_unavailable'),
  );
  expect(executed).toBeFalse();
});

test('redacts thrown provider diagnostics and supports public operations', async () => {
  const broker = createTrustedExternalApiBroker(
    createOptions({
      executeOperationAsync: () => {
        throw new Error('https://service.invalid?token=secret');
      },
    }),
  );

  expect(await broker.executeAsync({ context: CONTEXT, request: REQUEST })).toEqual(
    errorResponse(502, 'external_operation_failed'),
  );
  const publicBroker = createTrustedExternalApiBroker(
    createOptions({
      resolveOperationAsync: () => ({
        operation: { ...operation(), credentialsRequired: false },
        executionContext: undefined,
      }),
      resolveCredentialsAsync: () => undefined,
      executeOperationAsync: ({ credentials }) => ({
        status: credentials === undefined ? 204 : 500,
      }),
    }),
  );
  expect(await publicBroker.executeAsync({ context: CONTEXT, request: REQUEST })).toEqual({
    status: 204,
    headers: {},
  });
});

/*** Create the smallest secure broker port set and allow each test to override one boundary. */
function createOptions(
  overrides: Partial<CreateTrustedExternalApiBrokerOptions> = {},
): CreateTrustedExternalApiBrokerOptions {
  return {
    authorizeAsync: () => true,
    resolveOperationAsync: () => resolvedOperation(),
    validateInputAsync: ({ input }) => input,
    resolveCredentialsAsync: () => ({
      values: { authorization: 'Basic secret' },
    }),
    executeOperationAsync: () => ({ status: 200, publicBody: { ok: true } }),
    ...overrides,
  };
}

/*** Return the exact server-owned operation identity expected by the request fixture. */
function operation(): TrustedExternalApiOperation {
  return {
    apiId: REQUEST.apiId,
    endpointId: REQUEST.endpointId,
    operationId: REQUEST.operationId,
    credentialsRequired: true,
  };
}

interface TrustedExecutionContext {
  readonly credentialReference: string;
  readonly projectId: string;
}

/*** Bind the test operation to host-only state that the client cannot select. */
function resolvedOperation(): TrustedExternalApiResolvedOperation<undefined> {
  return { operation: operation(), executionContext: undefined };
}

/*** Create a deterministic caller-safe broker error assertion. */
function errorResponse(status: number, code: string) {
  return {
    status,
    headers: { 'content-type': 'application/json' },
    body: { error: { code } },
  };
}

/*** Return a runtime-shaped hostile request that cannot be represented by the public contract. */
function requestWithUpstreamUrl(): TrustedExternalApiBrokerRequest & {
  readonly upstreamUrl: string;
} {
  return { ...REQUEST, upstreamUrl: 'https://attacker.invalid' };
}

/*** Shape a hostile request whose apparent context must never reach host execution ports. */
function requestWithExecutionContext(): TrustedExternalApiBrokerRequest & {
  readonly executionContext: TrustedExecutionContext;
} {
  return {
    ...REQUEST,
    executionContext: {
      credentialReference: 'https://attacker.invalid/credentials',
      projectId: 'attacker-project',
    },
  };
}
