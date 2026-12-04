// output-contract: the result is valid against io-contract.json#/output and belongs to this task and run.
import type { AgentResult } from '../../runtime/provider.ts';
import { validate, type Schema } from '../json-schema.ts';
import { failGate, passGate, summarizeItems, type GateVerdict } from './verdict.ts';

export interface RunIdentity {
  readonly taskId: string;
  readonly runId: string;
}

/** A field of the result that names another task or run than the one that ran. */
function findForeignIds(result: Partial<AgentResult>, expected: RunIdentity): string[] {
  const fields = [
    ['taskId', result.taskId, expected.taskId],
    ['runId', result.runId, expected.runId],
  ] as const;
  return fields
    .filter(([, actual, wanted]) => actual !== undefined && actual !== wanted)
    .map(([field, actual, wanted]) => `/${field} is ${actual}, expected ${wanted}`);
}

export function checkOutputContract(
  result: unknown,
  contract: Schema,
  expected: RunIdentity
): GateVerdict {
  if (typeof contract !== 'object' || !contract['output'])
    return failGate('io-contract.json has no "output" schema');
  const parsed = (result ?? {}) as Partial<AgentResult>;
  const errors = [
    ...validate(result, contract['output'] as Schema, contract).map(
      error => `${error.path} ${error.message}`
    ),
    ...findForeignIds(parsed, expected),
  ];
  if (errors.length)
    return failGate(
      `${errors.length} contract violation(s): ${summarizeItems(errors)}`,
      errors.map(message => ({ message }))
    );
  return passGate(
    `${parsed.changedFiles?.length ?? 0} files, ${parsed.acTrace?.length ?? 0} AC traced`
  );
}
