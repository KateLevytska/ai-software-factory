// The Factory for one project (composition/): createFactory wires the store, the event bus, the
// context builder, the provider, the Quality Service of every role and the orchestrator.
import { FactoryBuilder, type Factory } from './composition/factory-builder.ts';
import type { FactoryOptions } from './composition/factory-options.ts';

export { FACTORY_ROOT } from './composition/factory-root.ts';
export { readProjectConfig, type ProjectConfig } from './composition/project-config.ts';
export {
  BaselineSource,
  IsolationMode,
  type FactoryOptions,
} from './composition/factory-options.ts';
export type { Factory } from './composition/factory-builder.ts';

export function createFactory(options: FactoryOptions = {}): Factory {
  return new FactoryBuilder(options).build();
}
