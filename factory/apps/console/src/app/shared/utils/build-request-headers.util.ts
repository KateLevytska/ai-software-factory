import { ParameterLocation } from '@shared/models/parameter-location.enum';
import type { ApiOperationViewModel } from '@shared/models/open-api.model';

/** The headers of a tried request: the header parameters typed in, and the bearer token when the operation is secured. */
export function buildRequestHeaders(
  operation: Pick<ApiOperationViewModel, 'parameters' | 'secured'>,
  values: Readonly<Record<string, string>>,
  token: string
): Record<string, string> {
  const typed = operation.parameters
    .filter(parameter => parameter.in === ParameterLocation.Header)
    .map(parameter => [parameter.name, values[`header:${parameter.name}`] ?? ''] as const)
    .filter(([, value]) => value !== '');
  const bearer = operation.secured && token ? [['Authorization', `Bearer ${token}`] as const] : [];
  return Object.fromEntries([...typed, ...bearer]);
}
