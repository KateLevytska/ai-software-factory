import type { ApiGroupViewModel, ApiOperationViewModel } from '@shared/models/open-api.model';
import { ApiReadiness } from '@shared/models/api-readiness.enum';
import { NO_TASK } from '@shared/models/api-readiness.constants';
import type {
  OperationReadiness,
  ReadyGroupViewModel,
  ReadyOperationViewModel,
} from '@shared/models/api-readiness.model';

/**
 * The contract's groups with the readiness of every operation (run-3, case 48); with `onlyReady`,
 * only what runs now, and no empty groups.
 */
export function buildReadyGroups(
  groups: readonly ApiGroupViewModel[],
  readiness: ReadonlyMap<string, OperationReadiness>,
  onlyReady: boolean
): ReadyGroupViewModel[] {
  return groups
    .map(group => ({ tag: group.tag, operations: addReadiness(group.operations, readiness) }))
    .map(group => ({
      ...group,
      operations: onlyReady ? group.operations.filter(isReady) : group.operations,
    }))
    .filter(group => group.operations.length > 0);
}

const UNPLANNED: OperationReadiness = {
  readiness: ApiReadiness.Unplanned,
  task: NO_TASK,
};

function addReadiness(
  operations: readonly ApiOperationViewModel[],
  readiness: ReadonlyMap<string, OperationReadiness>
): ReadyOperationViewModel[] {
  return operations.map(operation => ({
    operation,
    readiness: readiness.get(operation.id) ?? UNPLANNED,
  }));
}

const isReady = (item: ReadyOperationViewModel): boolean =>
  item.readiness.readiness === ApiReadiness.Ready;
