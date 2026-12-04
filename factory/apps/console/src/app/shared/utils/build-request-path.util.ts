import { ParameterLocation } from '@shared/models/parameter-location.enum';
import type { ApiOperationViewModel } from '@shared/models/open-api.model';

/** The request path with its path parameters filled in and the non-empty query parameters. */
export function buildRequestPath(
  operation: Pick<ApiOperationViewModel, 'path' | 'parameters'>,
  values: Readonly<Record<string, string>>
): string {
  const path = operation.path.replace(/\{([^}]+)\}/g, (_, name: string) =>
    encodeURIComponent(values[`path:${name}`] ?? '')
  );
  const query = operation.parameters
    .filter(
      parameter =>
        parameter.in === ParameterLocation.Query && (values[`query:${parameter.name}`] ?? '') !== ''
    )
    .map(
      parameter =>
        `${encodeURIComponent(parameter.name)}=${encodeURIComponent(values[`query:${parameter.name}`] ?? '')}`
    );
  return query.length ? `${path}?${query.join('&')}` : path;
}
