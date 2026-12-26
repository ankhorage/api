# Public API

## ApiApprovedHandler

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:68:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| approval | property | `ApiHandlerApproval` | yes |  |
| capability | property | `Capability` | yes |  |
| handler | property | `ApiHandler` | yes |  |

## ApiAuthorizationPolicy

Kind: `unknown`
Module: `src/types/api.ts`
Source: `src/types/api.ts:94:1`

## ApiAuthorizationRequest

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:88:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| binding | property | `ApiOperationBinding` | yes |  |
| context | property | `ApiCompositionContext` | yes |  |
| request | property | `ApiRequest` | yes |  |

## ApiCompositionContext

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:57:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| appId | property | `string` | yes |  |
| projectId | property | `string` | yes |  |

## ApiDatabaseAdapterRequest

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:99:1`

Describe the trusted data source and scope for which a host must supply a `DbAdapter`.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| binding | property | `ApiOperationBinding` | yes |  |
| context | property | `ApiCompositionContext` | yes |  |
| dataSource | property | `DatabaseDataSourceConfig` | yes |  |

## ApiDatabaseAdapterResolver

Kind: `unknown`
Module: `src/types/api.ts`
Source: `src/types/api.ts:105:1`

## ApiDatabaseComposition

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:110:1`

Trusted server-side configuration that executes declared database operations.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| dataSources | property | `DataSourceRegistry` | yes |  |
| resolveAdapter | property | `ApiDatabaseAdapterResolver` | yes |  |

## ApiHandler

Kind: `unknown`
Module: `src/types/api.ts`
Source: `src/types/api.ts:50:1`

## ApiHandlerApproval

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:75:1`

Bind one host-approved owner handler to its exact API operation and application scope.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| capabilityId | property | ``${string}.${string}`` | yes |  |
| intent | property | `DataOperationIntent` | yes |  |
| method | property | `DataOperationMethod` | yes |  |
| operationId | property | `string` | yes |  |
| owner | property | `string` | yes |  |
| scope | property | `ApiCompositionContext` | yes |  |

## ApiHandlerContext

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:44:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| binding | property | `ApiOperationBinding` | yes |  |
| capability | property | `Capability` | no |  |
| composition | property | `ApiCompositionContext` | no |  |

## ApiHandlerRegistry

Kind: `unknown`
Module: `src/types/api.ts`
Source: `src/types/api.ts:55:1`

## ApiHandlerResolutionRequest

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:62:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| binding | property | `ApiOperationBinding` | yes |  |
| context | property | `ApiCompositionContext` | yes |  |
| declaration | property | `InternalApiOperationHandlerDeclaration` | yes |  |

## ApiHandlerResolver

Kind: `unknown`
Module: `src/types/api.ts`
Source: `src/types/api.ts:84:1`

## ApiHandlerResponse

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:32:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| body | property | `unknown` | no |  |
| headers | property | `Readonly<Record<string, string>>` | no |  |
| status | property | `number` | no |  |

## ApiInvalidation

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:116:1`

Name the read capabilities whose previous results are no longer authoritative. No data.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| capabilities | property | `readonly string[]` | yes |  |

## ApiInvalidationSource

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:121:1`

Host-owned invalidation source that is already scoped to one subscriber.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| subscribe | property | `(listener: (invalidation: ApiInvalidation) => void) => () => void` | yes | Register a listener and return the function that removes it. |

## ApiOperationBinding

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:14:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| definition | property | `InternalRestApiDefinition` | yes |  |
| endpoint | property | `DataEndpointConfig` | yes |  |
| method | property | `DataOperationMethod` | yes |  |
| operation | property | `DataOperationConfig` | yes |  |
| operationId | property | `string` | yes |  |
| path | property | `string` | yes |  |

## ApiRequest

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:23:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| body | property | `unknown` | no |  |
| headers | property | `Readonly<Record<string, string>>` | yes |  |
| method | property | `DataOperationMethod` | yes |  |
| operationId | property | `string` | yes |  |
| params | property | `Readonly<Record<string, string>>` | yes |  |
| query | property | `Readonly<Record<string, string \| readonly string[]>>` | yes |  |

## ApiResponse

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:38:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| body | property | `unknown` | no |  |
| headers | property | `Readonly<Record<string, string>>` | yes |  |
| status | property | `number` | yes |  |

## ApiRuntime

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:159:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| bindings | property | `readonly ApiOperationBinding[]` | yes |  |
| definition | property | `InternalRestApiDefinition` | yes |  |
| dispatchAsync | method | `(request: ApiRequest) => Promise<ApiResponse>` | yes |  |
| getBinding | method | `(operationId: string) => ApiOperationBinding \| undefined` | yes |  |
| subscribeAsync | method | `(input: ApiSubscribeInput) => Promise<ApiSubscriptionResult>` | yes |  |

## ApiSubscribeInput

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:136:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| listener | property | `(invalidation: ApiInvalidation) => void` | yes |  |
| request | property | `ApiRequest` | yes |  |
| signal | property | `AbortSignal` | no |  |

## ApiSubscriptionHandler

Kind: `unknown`
Module: `src/types/api.ts`
Source: `src/types/api.ts:130:1`

Resolve the source for one subscribe request, whose `operationId` names the subscription.
Resolving `undefined` denies the subscription.

## ApiSubscriptionRegistry

Kind: `unknown`
Module: `src/types/api.ts`
Source: `src/types/api.ts:134:1`

## ApiSubscriptionResult

Kind: `unknown`
Module: `src/types/api.ts`
Source: `src/types/api.ts:144:1`

An accepted subscription is disposable; a rejected one carries the normalized response.

## ApiTransportAdapter

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:167:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| fromApiResponseAsync | method | `(response: ApiResponse, request: TRequest, binding: ApiOperationBinding) => Promise<TResponse>` | yes |  |
| toApiRequestAsync | method | `(request: TRequest, binding: ApiOperationBinding) => Promise<ApiRequest>` | yes |  |

## CAPABILITIES

Kind: `value`
Module: `src/capabilities/index.ts`
Source: `src/capabilities/index.ts:9:14`

## composeAuthorizedApiRuntime

Kind: `function`
Module: `src/features/execution/composeAuthorizedApiRuntime.ts`
Source: `src/features/execution/composeAuthorizedApiRuntime.ts:25:1`

Compose declared API operations with host-approved handlers and deny-by-default authorization.

Operations that declare a database target are executed generically through the host-resolved
`DbAdapter` for their trusted data source; they use the same authorization policy and scope.

Registered subscriptions may only name declared read capabilities that the same policy permits
the subscriber to read, checked when subscribing and again for every delivery.

### Signatures

- `(options: ComposeAuthorizedApiRuntimeOptions) => ApiRuntime`
  - options: `ComposeAuthorizedApiRuntimeOptions`
  - returns: `ApiRuntime`

## ComposeAuthorizedApiRuntimeOptions

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:148:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| authorizeAsync | property | `ApiAuthorizationPolicy` | yes |  |
| context | property | `ApiCompositionContext` | yes |  |
| database | property | `ApiDatabaseComposition` | no |  |
| definition | property | `InternalRestApiDefinition` | yes |  |
| resolveHandler | property | `ApiHandlerResolver` | yes |  |
| subscriptions | property | `Readonly<Record<string, ApiSubscriptionHandler>>` | no |  |

## createApiRuntime

Kind: `function`
Module: `src/features/execution/createApiRuntime.ts`
Source: `src/features/execution/createApiRuntime.ts:16:1`

Create the canonical executable API runtime for one portable internal REST definition.

### Signatures

- `(input: { readonly definition: InternalRestApiDefinition; readonly handlers: ApiHandlerRegistry; readonly subscriptions?: ApiSubscriptionRegistry; }) => ApiRuntime`
  - input: `{ readonly definition: InternalRestApiDefinition; readonly handlers: ApiHandlerRegistry; readonly subscriptions?: ApiSubscriptionRegistry; }`
  - returns: `ApiRuntime`

## createApiTransportHandler

Kind: `function`
Module: `src/features/execution/createApiTransportHandler.ts`
Source: `src/features/execution/createApiTransportHandler.ts:4:1`

Compose one framework adapter with the canonical runtime for a single operation binding.

### Signatures

- `(runtime: ApiRuntime, adapter: ApiTransportAdapter<TRequest, TResponse>, binding: ApiOperationBinding) => (request: TRequest) => Promise<TResponse>`
  - adapter: `ApiTransportAdapter<TRequest, TResponse>`
  - binding: `ApiOperationBinding`
  - runtime: `ApiRuntime`
  - returns: `(request: TRequest) => Promise<TResponse>`

## createTrustedExternalApiBroker

Kind: `function`
Module: `src/features/execution/createTrustedExternalApiBroker.ts`
Source: `src/features/execution/createTrustedExternalApiBroker.ts:19:1`

Create a framework-neutral, fail-closed boundary for generated-app external API operations.

The caller supplies operation identity and input only; trusted host ports own target,
credentials, authorization, validation, and caller-safe result projection.

Security tests: `createTrustedExternalApiBroker.test.ts#denies before resolving secrets or executing network work`

### Signatures

- `(options: CreateTrustedExternalApiBrokerOptions<TExecutionContext>) => TrustedExternalApiBroker`
  - options: `CreateTrustedExternalApiBrokerOptions<TExecutionContext>`
  - returns: `TrustedExternalApiBroker`

## CreateTrustedExternalApiBrokerOptions

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:240:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| authorizeAsync | property | `(input: { readonly context: TrustedExternalApiBrokerContext; readonly request: TrustedExternalApiBrokerRequest; }) => boolean \| Promise<boolean>` | yes |  |
| executeOperationAsync | property | `(input: { readonly executionContext: TExecutionContext; readonly input: unknown; readonly operation: TrustedExternalApiOperation; readonly credentials?: TrustedExternalApiCredentials; readonly signal?: AbortSignal; }) => Promise<TrustedExternalApiExecutionResult> \| TrustedExternalApiExecutionResult` | yes |  |
| requestBudget | property | `PersistentExternalRequestBudgetPort` | no |  |
| resolveCredentialsAsync | property | `(input: { readonly caller: TrustedExternalApiBrokerContext["caller"]; readonly executionContext: TExecutionContext; readonly operation: TrustedExternalApiOperation; readonly scope: TrustedExternalApiBrokerContext["scope"]; }) => Promise<TrustedExternalApiCredentials \| undefined> \| TrustedExternalApiCredentials \| undefined` | yes |  |
| resolveOperationAsync | property | `(input: { readonly request: TrustedExternalApiBrokerRequest; readonly scope: TrustedExternalApiBrokerContext["scope"]; }) => Promise<TrustedExternalApiResolvedOperation<TExecutionContext> \| undefined> \| TrustedExternalApiResolvedOperation<TExecutionContext> \| undefined` | yes |  |
| validateInputAsync | property | `(input: { readonly input: unknown; readonly operation: TrustedExternalApiOperation; }) => unknown` | yes |  |

## createWorkerTrustedApiHandler

Kind: `function`
Module: `src/features/execution/createWorkerTrustedApiHandler.ts`
Source: `src/features/execution/createWorkerTrustedApiHandler.ts:8:1`

Create a Fetch-standard trusted API handler with mandatory durable request admission.

### Signatures

- `(options: CreateWorkerTrustedApiHandlerOptions<TExecutionContext>) => (request: Request) => Promise<Response>`
  - options: `CreateWorkerTrustedApiHandlerOptions<TExecutionContext>`
  - returns: `(request: Request) => Promise<Response>`

## CreateWorkerTrustedApiHandlerOptions

Kind: `type`
Module: `src/types/worker.ts`
Source: `src/types/worker.ts:6:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| authenticateCallerAsync | property | `(request: Request) => Promise<unknown>` | yes |  |
| broker | property | `CreateTrustedExternalApiBrokerOptions<TExecutionContext>` | yes |  |
| scope | property | `{ readonly appId: string; readonly environment: string; readonly projectId: string; }` | yes |  |

## PersistentExternalRequestBudgetPort

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:233:1`

Host-owned durable admission shared across callers, processes and runtime isolates.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| reserveAsync | method | `(input: { readonly operation: TrustedExternalApiOperation; readonly scope: TrustedExternalApiBrokerContext["scope"]; }) => Promise<PersistentExternalRequestReservation \| undefined>` | yes |  |

## PersistentExternalRequestReservation

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:227:1`

A durable reservation covers one execution; releasing it never refunds the attempt.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| releaseAsync | method | `() => Promise<void>` | yes |  |
| signal | property | `AbortSignal` | yes |  |

## projectApiCapabilities

Kind: `function`
Module: `src/features/execution/projectApiCapabilities.ts`
Source: `src/features/execution/projectApiCapabilities.ts:13:1`

Project one internal REST API definition into canonical invocable API capabilities.

### Signatures

- `(definition: InternalRestApiDefinition) => readonly Capability[]`
  - definition: `InternalRestApiDefinition`
  - returns: `readonly Capability[]`

## resolveApiOperationBindings

Kind: `function`
Module: `src/features/execution/resolveApiOperationBindings.ts`
Source: `src/features/execution/resolveApiOperationBindings.ts:8:1`

Resolve one portable internal REST definition into deterministic executable operation bindings.

### Signatures

- `(definition: InternalRestApiDefinition) => readonly ApiOperationBinding[]`
  - definition: `InternalRestApiDefinition`
  - returns: `readonly ApiOperationBinding[]`

## TrustedExternalApiBroker

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:219:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| executeAsync | method | `(input: { readonly context: TrustedExternalApiBrokerContext; readonly request: TrustedExternalApiBrokerRequest; }) => Promise<ApiResponse>` | yes |  |

## TrustedExternalApiBrokerContext

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:177:1`

Describe the authenticated host context that scopes one generated-app broker request.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| caller | property | `unknown` | yes |  |
| scope | property | `{ readonly appId: string; readonly environment: string; readonly projectId: string; }` | yes |  |

## TrustedExternalApiBrokerRequest

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:187:1`

Describe the only client-controlled values accepted by the trusted external API broker.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| apiId | property | `string` | yes |  |
| endpointId | property | `string` | yes |  |
| input | property | `unknown` | no |  |
| operationId | property | `string` | yes |  |

## TrustedExternalApiCredentials

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:209:1`

Describe server-only credentials resolved for a trusted external API operation.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| values | property | `Readonly<Record<string, string>>` | yes |  |

## TrustedExternalApiExecutionResult

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:214:1`

Describe the caller-safe result returned after trusted operation execution.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| publicBody | property | `unknown` | no |  |
| status | property | `number` | yes |  |

## TrustedExternalApiOperation

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:195:1`

Describe an operation resolved exclusively from trusted server-side application state.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| apiId | property | `string` | yes |  |
| credentialsRequired | property | `boolean` | no |  |
| endpointId | property | `string` | yes |  |
| operationId | property | `string` | yes |  |

## TrustedExternalApiResolvedOperation

Kind: `type`
Module: `src/types/api.ts`
Source: `src/types/api.ts:203:1`

Bind an exact trusted operation to opaque host state for one broker execution.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| executionContext | property | `TExecutionContext` | yes |  |
| operation | property | `TrustedExternalApiOperation` | yes |  |
