import type { TrustedExternalApiBrokerRequest } from '../../types/api.js';

const BODY_LIMIT = 1_048_576;

/*** Read only canonical operation identity and bounded JSON input from the Fetch request. */
export async function readWorkerBrokerRequestAsync(
  request: Request,
): Promise<TrustedExternalApiBrokerRequest | undefined> {
  try {
    const match = /^\/api\/runtime\/external\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(
      new URL(request.url).pathname,
    );
    if (!match?.[1] || !match[2] || !match[3]) return undefined;
    const apiId = decodeURIComponent(match[1]);
    const endpointId = decodeURIComponent(match[2]);
    const operationId = decodeURIComponent(match[3]);
    if ([apiId, endpointId, operationId].some((id) => !id.trim() || id.includes('/'))) {
      return undefined;
    }
    const body = await readBoundedBodyAsync(request);
    if (body === undefined || !isInputBody(body)) return undefined;
    return {
      apiId,
      endpointId,
      operationId,
      ...(body.input === undefined ? {} : { input: body.input }),
    };
  } catch {
    return undefined;
  }
}

/*** Limit actual streamed bytes independently of caller-controlled Content-Length. */
async function readBoundedBodyAsync(request: Request): Promise<unknown> {
  if (request.body === null) return {};
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const chunks: string[] = [];
  // Stream consumption owns the mutable byte counter and buffer.
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > BODY_LIMIT) {
        await reader.cancel();
        return undefined;
      }
      chunks.push(decoder.decode(chunk.value, { stream: true }));
    }
    chunks.push(decoder.decode());
    const body: unknown = JSON.parse(chunks.join(''));
    return body;
  } finally {
    reader.releaseLock();
  }
}

/*** Reject any caller-controlled fields other than input. */
function isInputBody(value: unknown): value is { readonly input?: unknown } {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).every((key) => key === 'input')
  );
}
