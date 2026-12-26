---
'@ankhorage/api': minor
---

Add authorized host-provided invalidation subscriptions: `ApiRuntime.subscribeAsync`, the
`subscriptions` registration option on `composeAuthorizedApiRuntime` and `createApiRuntime`, and the
`ApiInvalidation`, `ApiInvalidationSource`, `ApiSubscribeInput`, `ApiSubscriptionHandler`,
`ApiSubscriptionRegistry` and `ApiSubscriptionResult` types. Request/response dispatch is unchanged.
