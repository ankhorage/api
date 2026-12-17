import type {
  CreateTrustedExternalApiBrokerOptions,
  TrustedExternalApiBrokerContext,
} from './api.js';

export interface CreateWorkerTrustedApiHandlerOptions<TExecutionContext = unknown> {
  /** A persistent request budget is mandatory for this serverless transport. */
  readonly broker: CreateTrustedExternalApiBrokerOptions<TExecutionContext>;
  readonly scope: TrustedExternalApiBrokerContext['scope'];
  /** The trusted host verifies the session, not a caller-provided identity. */
  readonly authenticateCallerAsync: (request: Request) => Promise<unknown>;
}
