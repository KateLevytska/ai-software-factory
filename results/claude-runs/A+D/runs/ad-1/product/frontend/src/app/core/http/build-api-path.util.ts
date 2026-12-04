/** `{name}` placeholders of a contract path, as the API contract writes them. */
const PLACEHOLDER = /\{(\w+)\}/g;

/**
 * An API path from its endpoint — the contract's own path, `/hotels/{id}/rooms` — and its
 * parameters, each encoded (FE-DATA-02). A placeholder without a value is an error, not a request
 * to `/hotels/undefined`.
 */
export function buildApiPath(
  endpoint: string,
  params: Readonly<Record<string, string | number>> = {}
): string {
  return endpoint.replace(PLACEHOLDER, (_, name: string) => {
    const value = params[name];
    if (value === undefined) throw new Error(`${endpoint}: no value for {${name}}`);
    return encodeURIComponent(String(value));
  });
}
