import type { ApiResponse, TrustedExternalApiOperation } from '../../types/api.js';
import type { CreateWorkerTrustedApiHandlerOptions } from '../../types/worker.js';
import { createTrustedExternalApiBroker } from './createTrustedExternalApiBroker.js';
import { readWorkerBrokerRequestAsync } from './readWorkerBrokerRequestAsync.js';

/*** Create a Fetch-standard trusted API handler with mandatory durable request admission. */
export function createWorkerTrustedApiHandler<
  TResolvedOperation extends TrustedExternalApiOperation,
>(
  options: CreateWorkerTrustedApiHandlerOptions<TResolvedOperation>,
): (request: Request) => Promise<Response> {
  const broker = createTrustedExternalApiBroker(options.broker);
  return async (request) => {
    if (options.broker.requestBudget === undefined) {
      return errorResponse(503, 'external_request_budget_unavailable');
    }
    if (request.method !== 'POST') return errorResponse(405, 'method_not_allowed');
    try {
      const caller = await options.authenticateCallerAsync(request);
      if (caller === undefined || caller === null) return errorResponse(401, 'unauthorized');
      const input = await readWorkerBrokerRequestAsync(request);
      if (input === undefined) return errorResponse(400, 'invalid_request');
      const result = await broker.executeAsync({
        context: { caller, scope: options.scope },
        request: input,
      });
      return toResponse(result);
    } catch {
      return errorResponse(502, 'external_operation_failed');
    }
  };
}

/*** Translate the public broker result without exposing exception or provider details. */
function toResponse(result: ApiResponse): Response {
  if (result.status < 200 || result.status > 599) {
    return errorResponse(502, 'external_operation_failed');
  }
  const bodyForbidden = [204, 205, 304].includes(result.status);
  return new Response(
    bodyForbidden || result.body === undefined ? null : JSON.stringify(result.body),
    {
      status: result.status,
      headers: {
        ...result.headers,
        'content-type': 'application/json',
        'cache-control': 'no-store',
      },
    },
  );
}

/*** Produce a caller-safe Fetch error response. */
function errorResponse(status: number, code: string): Response {
  return Response.json({ error: { code } }, { status, headers: { 'cache-control': 'no-store' } });
}
