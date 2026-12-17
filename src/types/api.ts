import type { Capability } from '@ankhorage/contracts/capability';
import type {
  DatabaseDataSourceConfig,
  DataEndpointConfig,
  DataOperationConfig,
  DataOperationIntent,
  DataOperationMethod,
  DataSourceRegistry,
  InternalApiOperationHandlerDeclaration,
  InternalRestApiDefinition,
} from '@ankhorage/contracts/data';
import type { DbAdapter } from '@ankhorage/contracts/db';

export interface ApiOperationBinding {
  readonly definition: InternalRestApiDefinition;
  readonly endpoint: DataEndpointConfig;
  readonly method: DataOperationMethod;
  readonly operation: DataOperationConfig;
  readonly operationId: string;
  readonly path: string;
}

export interface ApiRequest {
  readonly headers: Readonly<Record<string, string>>;
  readonly method: DataOperationMethod;
  readonly operationId: string;
  readonly params: Readonly<Record<string, string>>;
  readonly query: Readonly<Record<string, readonly string[] | string>>;
  readonly body?: unknown;
}

export interface ApiHandlerResponse {
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly status?: number;
}

export interface ApiResponse {
  readonly headers: Readonly<Record<string, string>>;
  readonly status: number;
  readonly body?: unknown;
}

export interface ApiHandlerContext {
  readonly binding: ApiOperationBinding;
  readonly capability?: Capability;
  readonly composition?: ApiCompositionContext;
}

export type ApiHandler = (
  request: ApiRequest,
  context: ApiHandlerContext,
) => ApiHandlerResponse | Promise<ApiHandlerResponse>;

export type ApiHandlerRegistry = Readonly<Record<string, ApiHandler>>;

export interface ApiCompositionContext {
  readonly appId: string;
  readonly projectId: string;
}

export interface ApiHandlerResolutionRequest {
  readonly binding: ApiOperationBinding;
  readonly context: ApiCompositionContext;
  readonly declaration: InternalApiOperationHandlerDeclaration;
}

export interface ApiApprovedHandler {
  readonly approval: ApiHandlerApproval;
  readonly capability: Capability;
  readonly handler: ApiHandler;
}

/*** Bind one host-approved owner handler to its exact API operation and application scope. */
export interface ApiHandlerApproval {
  readonly capabilityId: Capability['id'];
  readonly intent: DataOperationIntent;
  readonly method: DataOperationMethod;
  readonly operationId: string;
  readonly owner: string;
  readonly scope: ApiCompositionContext;
}

export type ApiHandlerResolver = (
  request: ApiHandlerResolutionRequest,
) => ApiApprovedHandler | undefined;

export interface ApiAuthorizationRequest {
  readonly binding: ApiOperationBinding;
  readonly context: ApiCompositionContext;
  readonly request: ApiRequest;
}

export type ApiAuthorizationPolicy = (
  request: ApiAuthorizationRequest,
) => boolean | Promise<boolean>;

/*** Describe the trusted data source and scope for which a host must supply a `DbAdapter`. */
export interface ApiDatabaseAdapterRequest {
  readonly binding: ApiOperationBinding;
  readonly context: ApiCompositionContext;
  readonly dataSource: DatabaseDataSourceConfig;
}

export type ApiDatabaseAdapterResolver = (
  request: ApiDatabaseAdapterRequest,
) => DbAdapter | undefined;

/*** Trusted server-side configuration that executes declared database operations. */
export interface ApiDatabaseComposition {
  readonly dataSources: DataSourceRegistry;
  readonly resolveAdapter: ApiDatabaseAdapterResolver;
}

export interface ComposeAuthorizedApiRuntimeOptions {
  readonly authorizeAsync: ApiAuthorizationPolicy;
  readonly context: ApiCompositionContext;
  readonly definition: InternalRestApiDefinition;
  readonly resolveHandler: ApiHandlerResolver;
  /** Required when the definition declares database operations. */
  readonly database?: ApiDatabaseComposition;
}

export interface ApiRuntime {
  readonly bindings: readonly ApiOperationBinding[];
  readonly definition: InternalRestApiDefinition;
  dispatchAsync(request: ApiRequest): Promise<ApiResponse>;
  getBinding(operationId: string): ApiOperationBinding | undefined;
}

export interface ApiTransportAdapter<TRequest, TResponse> {
  fromApiResponseAsync(
    response: ApiResponse,
    request: TRequest,
    binding: ApiOperationBinding,
  ): Promise<TResponse>;
  toApiRequestAsync(request: TRequest, binding: ApiOperationBinding): Promise<ApiRequest>;
}

/*** Describe the authenticated host context that scopes one generated-app broker request. */
export interface TrustedExternalApiBrokerContext {
  readonly caller: unknown;
  readonly scope: {
    readonly appId: string;
    readonly environment: string;
    readonly projectId: string;
  };
}

/*** Describe the only client-controlled values accepted by the trusted external API broker. */
export interface TrustedExternalApiBrokerRequest {
  readonly apiId: string;
  readonly endpointId: string;
  readonly operationId: string;
  readonly input?: unknown;
}

/*** Describe an operation resolved exclusively from trusted server-side application state. */
export interface TrustedExternalApiOperation {
  readonly apiId: string;
  readonly endpointId: string;
  readonly operationId: string;
  readonly credentialsRequired?: boolean;
}

/*** Bind an exact trusted operation to opaque host state for one broker execution. */
export interface TrustedExternalApiResolvedOperation<TExecutionContext = unknown> {
  readonly executionContext: TExecutionContext;
  readonly operation: TrustedExternalApiOperation;
}

/*** Describe server-only credentials resolved for a trusted external API operation. */
export interface TrustedExternalApiCredentials {
  readonly values: Readonly<Record<string, string>>;
}

/*** Describe the caller-safe result returned after trusted operation execution. */
export interface TrustedExternalApiExecutionResult {
  readonly status: number;
  readonly publicBody?: unknown;
}

export interface TrustedExternalApiBroker {
  executeAsync(input: {
    readonly context: TrustedExternalApiBrokerContext;
    readonly request: TrustedExternalApiBrokerRequest;
  }): Promise<ApiResponse>;
}

/*** A durable reservation covers one execution; releasing it never refunds the attempt. */
export interface PersistentExternalRequestReservation {
  readonly signal: AbortSignal;
  releaseAsync(): Promise<void>;
}

/*** Host-owned durable admission shared across callers, processes and runtime isolates. */
export interface PersistentExternalRequestBudgetPort {
  reserveAsync(input: {
    readonly operation: TrustedExternalApiOperation;
    readonly scope: TrustedExternalApiBrokerContext['scope'];
  }): Promise<PersistentExternalRequestReservation | undefined>;
}

export interface CreateTrustedExternalApiBrokerOptions<TExecutionContext = unknown> {
  readonly requestBudget?: PersistentExternalRequestBudgetPort;
  readonly authorizeAsync: (input: {
    readonly context: TrustedExternalApiBrokerContext;
    readonly request: TrustedExternalApiBrokerRequest;
  }) => boolean | Promise<boolean>;
  readonly executeOperationAsync: (input: {
    readonly executionContext: TExecutionContext;
    readonly input: unknown;
    readonly operation: TrustedExternalApiOperation;
    readonly credentials?: TrustedExternalApiCredentials;
    readonly signal?: AbortSignal;
  }) => Promise<TrustedExternalApiExecutionResult> | TrustedExternalApiExecutionResult;
  readonly resolveCredentialsAsync: (input: {
    readonly caller: TrustedExternalApiBrokerContext['caller'];
    readonly executionContext: TExecutionContext;
    readonly operation: TrustedExternalApiOperation;
    readonly scope: TrustedExternalApiBrokerContext['scope'];
  }) =>
    Promise<TrustedExternalApiCredentials | undefined> | TrustedExternalApiCredentials | undefined;
  readonly resolveOperationAsync: (input: {
    readonly request: TrustedExternalApiBrokerRequest;
    readonly scope: TrustedExternalApiBrokerContext['scope'];
  }) =>
    | Promise<TrustedExternalApiResolvedOperation<TExecutionContext> | undefined>
    | TrustedExternalApiResolvedOperation<TExecutionContext>
    | undefined;
  readonly validateInputAsync: (input: {
    readonly input: unknown;
    readonly operation: TrustedExternalApiOperation;
  }) => unknown;
}
