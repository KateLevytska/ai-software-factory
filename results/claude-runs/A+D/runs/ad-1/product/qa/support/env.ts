// The addresses and secrets the suites are given (QA-BOX-03): never a default.

/** The value of an environment variable the suite needs; a missing one fails the setup. */
export function readRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set: the suite needs it`);
  return value;
}
