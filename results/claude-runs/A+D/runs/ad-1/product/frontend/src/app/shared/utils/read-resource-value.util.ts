import { Resource } from '@angular/core';

/** A resource's value, or undefined while it has none (loading or failed: reading it then throws). */
export function readResourceValue<Value>(resource: Resource<Value | undefined>): Value | undefined {
  return resource.hasValue() ? resource.value() : undefined;
}
