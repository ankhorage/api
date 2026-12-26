# @ankhorage/api

## 0.12.0

### Minor Changes

- d434c9f: Add authorized host-provided invalidation subscriptions: `ApiRuntime.subscribeAsync`, the
  `subscriptions` registration option on `composeAuthorizedApiRuntime` and `createApiRuntime`, and the
  `ApiInvalidation`, `ApiInvalidationSource`, `ApiSubscribeInput`, `ApiSubscriptionHandler`,
  `ApiSubscriptionRegistry` and `ApiSubscriptionResult` types. Request/response dispatch is unchanged.

## 0.11.0

### Minor Changes

- 09960af: Materialize declared server-generated database insert fields after authorization.

## 0.10.0

### Minor Changes

- fa78465: Execute declared database operations (`select`, `findById`, `insert`, `update`, `delete`) generically through the provider-neutral `DbAdapter` inside `composeAuthorizedApiRuntime`. Data source, collection, allowed operation and fields are resolved only from the trusted server-side configuration passed as the new optional `database` composition option. Inputs are validated against the declared collection fields and any explicitly declared operation request schema (types, enums, required and additional properties, composition and schema references), filtering, sorting and paging use the existing `DbFilter`, `DbSort` and `DbPage` contracts, and responses reflect the `DbResult` truthfully. Raises the `@ankhorage/contracts` dependency range to `^29.6.1` and `@ankhorage/capability` to `^0.2.3`.

## 0.9.0

### Minor Changes

- 92464db: Pass an opaque server-resolved execution context from trusted external API operation resolution to credential resolution and execution.

## 0.8.0

### Minor Changes

- 4eee41f: Add a Fetch-standard trusted external API handler and injectable persistent request-budget reservation port for serverless hosts.

## 0.7.0

### Minor Changes

- 4e6596d: Preserve server-resolved trusted external API operation context through broker validation, credential resolution, and execution.

## 0.6.1

### Patch Changes

- ccce29a: Pass the verified broker caller to credential resolution so host compositions can use caller-bound credentials.

## 0.6.0

### Minor Changes

- bf3fe6d: Add a framework-neutral trusted generated-app external API broker with injected authorization, operation resolution, credential resolution, validation, and execution ports.

## 0.5.2

### Patch Changes

- 293ef6e: Document the existing empty API capability catalog in package metadata.

## 0.5.1

### Patch Changes

- 6aa2056: Add canonical repository metadata.

## 0.5.0

### Minor Changes

- aff38ca: Resolve declared internal API operation capabilities through host-approved executable owner handlers before exposing routes.

## 0.4.0

### Minor Changes

- 0581f54: Compose manifest-declared API operations with approved handlers, explicit app/project scope, and fail-closed authorization.

## 0.3.1

### Patch Changes

- 683b338: Migrate API capabilities to the singular Contracts 26 declaration and the published standalone Capability ID validator.

## 0.3.0

### Minor Changes

- 8f52b7f: Project authored internal REST operations into canonical API capabilities with stable semantic ids and schema-driven binding metadata.

## 0.2.0

### Minor Changes

- 1d84b7f: Preserve the original transport request and operation binding when mapping runtime responses so stateful HTTP adapters such as Fastify can reply without shared mutable context.

## 0.1.0

### Minor Changes

- 5e69acf: Establish the framework-neutral Ankhorage API runtime, operation dispatch, and transport adapter contract.
