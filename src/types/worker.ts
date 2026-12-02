import type {
  CreateTrustedExternalApiBrokerOptions,
  TrustedExternalApiBrokerContext,
  TrustedExternalApiOperation,
} from './api.js';

export interface CreateWorkerTrustedApiHandlerOptions<
  TResolvedOperation extends TrustedExternalApiOperation = TrustedExternalApiOperation,
> {
  readonly scope: TrustedExternalApiBrokerContext['scope'];
  /** The trusted host verifies the session, not a caller-provided identity. */
  readonly authenticateCallerAsync: (request: Request) => Promise<unknown>;
  /** A persistent request budget is mandatory for this serverless transport. */
  readonly broker: CreateTrustedExternalApiBrokerOptions<TResolvedOperation>;
}
