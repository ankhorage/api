import type { InternalRestApiDefinition } from '@ankhorage/contracts/data';

import type {
  ApiInvalidation,
  ApiInvalidationSource,
  ApiOperationBinding,
  ApiRequest,
  ApiSubscriptionHandler,
  ApiSubscriptionRegistry,
} from '../../types/api.js';

interface AuthorizedSubscriptionPolicy {
  readonly declarations: NonNullable<InternalRestApiDefinition['handlers']>;
  readonly readBindings: readonly ApiOperationBinding[];
  readonly subscriptions: ApiSubscriptionRegistry;
  readonly isAuthorizedAsync: (
    binding: ApiOperationBinding,
    request: ApiRequest,
  ) => Promise<boolean>;
}

/*** Wrap host subscriptions so they only reveal read capabilities the subscriber may read. */
export function createAuthorizedApiSubscriptions(
  policy: AuthorizedSubscriptionPolicy,
): ApiSubscriptionRegistry {
  const reads = new Map<string, ApiOperationBinding>(
    policy.readBindings.flatMap((binding) => {
      const capability = policy.declarations[binding.operationId]?.capability;
      return capability === undefined ? [] : [[capability, binding] as const];
    }),
  );
  const entries = Object.entries(policy.subscriptions);
  if (entries.length > 0 && reads.size === 0) {
    throw new Error('API subscriptions require at least one declared read capability.');
  }

  return Object.fromEntries(
    entries.map(([id, handler]) => [id, createAuthorizedSubscription(handler, reads, policy)]),
  );
}

/*** Deny the subscriber before resolving the host source unless it may read something. */
function createAuthorizedSubscription(
  handler: ApiSubscriptionHandler,
  reads: ReadonlyMap<string, ApiOperationBinding>,
  policy: AuthorizedSubscriptionPolicy,
): ApiSubscriptionHandler {
  return async (request) => {
    const permitted = await selectPermittedAsync([...reads.keys()], reads, request, policy);
    if (permitted.length === 0) return undefined;

    const source = await handler(request);
    return source ? filterSource(source, reads, request, policy) : undefined;
  };
}

/*** Re-authorize each delivery and forward only permitted capability names. */
function filterSource(
  source: ApiInvalidationSource,
  reads: ReadonlyMap<string, ApiOperationBinding>,
  request: ApiRequest,
  policy: AuthorizedSubscriptionPolicy,
): ApiInvalidationSource {
  return {
    subscribe: (listener) => {
      /*** Forward a fresh object so that no other host field reaches the subscriber. */
      const deliverAsync = async ({ capabilities }: ApiInvalidation): Promise<void> => {
        const permitted = await selectPermittedAsync(capabilities, reads, request, policy);
        if (permitted.length > 0) listener({ capabilities: permitted });
      };
      return source.subscribe((invalidation) => {
        // A malformed host invalidation is dropped rather than left as an unhandled rejection.
        void deliverAsync(invalidation).catch(() => undefined);
      });
    },
  };
}

/*** Keep the names whose declared read operation the existing authorization policy permits. */
async function selectPermittedAsync(
  capabilities: readonly string[],
  reads: ReadonlyMap<string, ApiOperationBinding>,
  request: ApiRequest,
  policy: AuthorizedSubscriptionPolicy,
): Promise<readonly string[]> {
  const decisions = await Promise.all(
    [...new Set(capabilities)].map(async (capability) => {
      const binding = reads.get(capability);
      if (!binding) return [];
      const allowed = await policy.isAuthorizedAsync(binding, {
        headers: request.headers,
        method: binding.method,
        operationId: binding.operationId,
        params: request.params,
        query: request.query,
      });
      return allowed ? [capability] : [];
    }),
  );
  return decisions.flat();
}
