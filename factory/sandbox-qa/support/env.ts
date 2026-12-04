// The addresses of the product under test come from the environment, never from a
// default in a test (QA-BOX-03): a missing one stops the run with its name.

/** The value of a required environment variable; throws with its name when it is not set. */
export function readRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set: the address of the product under test`);
  return value;
}
