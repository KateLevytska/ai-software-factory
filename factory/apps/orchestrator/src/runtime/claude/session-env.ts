// The environment of an agent's session (S-3): only what its tools need, never the terminal's secrets.
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  INSTALLATION_ENV_NAMES,
  PROVIDER_SECRETS,
  SECRET_HOME_PATHS,
  SECRET_NAME,
  SESSION_ENV_FIXED,
  SESSION_ENV_NAMES,
  SESSION_ENV_PREFIXES,
} from './session-env.config.ts';

type Environment = Readonly<Record<string, string | undefined>>;

/** Whether a session may see a variable of the orchestrator's environment. */
export function isSessionVariable(name: string): boolean {
  if (PROVIDER_SECRETS.has(name) || INSTALLATION_ENV_NAMES.has(name)) return true;
  if (SECRET_NAME.test(name)) return false;
  return (
    SESSION_ENV_NAMES.has(name) || SESSION_ENV_PREFIXES.some(prefix => name.startsWith(prefix))
  );
}

/** The variables of `env` a session may see, with the Factory's fixed ones (npx installs nothing). */
export function pickSessionEnv(env: Environment): Record<string, string | undefined> {
  const picked = Object.fromEntries(
    Object.entries(env).filter(([name]) => isSessionVariable(name))
  );
  return { ...picked, ...SESSION_ENV_FIXED };
}

/** The secret folders of a home folder, as absolute paths for the sandbox's denyRead. */
export function listSecretHomePaths(home: string = homedir()): string[] {
  return SECRET_HOME_PATHS.map(path => join(home, path));
}
