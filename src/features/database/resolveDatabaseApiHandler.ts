import type {
  ApiHandler,
  ApiOperationBinding,
  ComposeAuthorizedApiRuntimeOptions,
} from '../../types/api.js';

import { createDatabaseOperationHandler } from './createDatabaseOperationHandler.js';
import { resolveDatabaseOperationPlan } from './resolveDatabaseOperationPlan.js';

/***
 * Resolve the generic handler of one declared database operation from trusted server configuration.
 *
 * The data source comes from the host-provided registry and the adapter from the host-provided
 * resolver, scoped to the composition's app and project. Unresolvable declarations throw so a
 * partially configured API is never exposed.
 */
export function resolveDatabaseApiHandler(
  binding: ApiOperationBinding,
  options: ComposeAuthorizedApiRuntimeOptions,
): ApiHandler {
  const { database } = options;
  const dataSourceId = binding.operation.database?.dataSourceId;
  if (!database || dataSourceId === undefined) {
    throw new Error(
      `No database configuration is available for API operation ${binding.operationId}.`,
    );
  }

  const dataSource = new Map(Object.entries(database.dataSources)).get(dataSourceId);
  if (dataSource?.kind !== 'database') {
    throw new Error(
      `API operation ${binding.operationId} targets unknown data source ${dataSourceId}.`,
    );
  }

  const plan = resolveDatabaseOperationPlan(binding, dataSource);
  const adapter = database.resolveAdapter({ binding, context: options.context, dataSource });
  if (!adapter) {
    throw new Error(`No database adapter is available for API operation ${binding.operationId}.`);
  }

  return createDatabaseOperationHandler({ adapter, intent: binding.operation.intent, plan });
}
