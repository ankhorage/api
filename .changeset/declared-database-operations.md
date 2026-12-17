---
'@ankhorage/api': minor
---

Execute declared database operations (`select`, `findById`, `insert`, `update`, `delete`) generically through the provider-neutral `DbAdapter` inside `composeAuthorizedApiRuntime`. Data source, collection, allowed operation and fields are resolved only from the trusted server-side configuration passed as the new optional `database` composition option. Inputs are validated against the declared collection fields and any explicitly declared operation request schema (types, enums, required and additional properties, composition and schema references), filtering, sorting and paging use the existing `DbFilter`, `DbSort` and `DbPage` contracts, and responses reflect the `DbResult` truthfully. Raises the `@ankhorage/contracts` dependency range to `^29.6.1` and `@ankhorage/capability` to `^0.2.3`.
