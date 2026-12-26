import type {
  ApiInvalidationSource,
  ApiResponse,
  ApiSubscribeInput,
  ApiSubscriptionRegistry,
  ApiSubscriptionResult,
} from '../../types/api.js';

/***
 * Open one explicitly registered subscription and own its lifecycle.
 *
 * Disposal and transport disconnect remove the source listener exactly once, and nothing is
 * delivered afterwards.
 */
export async function openApiSubscriptionAsync(
  input: ApiSubscribeInput,
  subscriptions: ApiSubscriptionRegistry,
): Promise<ApiSubscriptionResult> {
  const id = input.request.operationId;
  // A map lookup cannot resolve inherited object members such as `constructor`.
  const handler = new Map(Object.entries(subscriptions)).get(id);
  if (!handler) return rejected(404, 'subscription_not_found', id);

  try {
    const source = await handler(input.request);
    if (!source) return rejected(403, 'forbidden', id);
    return { status: 'subscribed', dispose: attachListener(source, input) };
  } catch {
    return rejected(500, 'subscription_failed', id);
  }
}

/*** Attach the listener unless the transport already disconnected, and return its disposer. */
function attachListener(source: ApiInvalidationSource, input: ApiSubscribeInput): () => void {
  const { listener, signal } = input;
  const subscription = new AbortController();
  /*** End this subscription; repeated calls have no effect. */
  const dispose = (): void => subscription.abort();
  if (signal?.aborted) return dispose;

  const unsubscribe = source.subscribe((invalidation) => {
    if (subscription.signal.aborted || signal?.aborted) return;
    try {
      listener(invalidation);
    } catch {
      // A failing transport listener must not affect the host source or other subscribers.
    }
  });
  subscription.signal.addEventListener(
    'abort',
    () => {
      signal?.removeEventListener('abort', dispose);
      try {
        unsubscribe();
      } catch {
        // Disposal runs on disconnect, where no caller can handle a host failure.
      }
    },
    { once: true },
  );
  signal?.addEventListener('abort', dispose, { once: true });
  if (signal?.aborted) dispose();
  return dispose;
}

/*** Create one deterministic rejection that exposes no host diagnostics. */
function rejected(status: number, code: string, operationId: string): ApiSubscriptionResult {
  const response: ApiResponse = {
    status,
    headers: { 'content-type': 'application/json' },
    body: { error: { code, operationId } },
  };
  return { status: 'rejected', response };
}
