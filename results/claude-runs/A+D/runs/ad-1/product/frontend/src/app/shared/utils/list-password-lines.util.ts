import { PasswordLine } from '@shared/models/password-line.model';
import { listPasswordRequirements } from './list-password-requirements.util';

/** Which lines a password field shows under its input. */
export interface PasswordLineOptions {
  readonly showRequirements: boolean;
  readonly showMatch: boolean;
  /** The form reports that the confirm field differs from the new password. */
  readonly differs: boolean;
}

/** The requirement lines (DEF-FLD-04) and the match line of a confirm field (DEF-ACC-04). */
export function listPasswordLines(password: string, options: PasswordLineOptions): PasswordLine[] {
  const requirements = options.showRequirements ? listPasswordRequirements(password) : [];
  const match = options.showMatch
    ? [{ requirement: null, met: Boolean(password) && !options.differs }]
    : [];
  return [...requirements, ...match];
}
