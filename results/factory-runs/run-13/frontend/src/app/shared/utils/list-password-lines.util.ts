import { PASSWORD_LINE_ORDER, PASSWORD_LINE_TEXT } from '../models/password-lines.constants';
import type { PasswordLine } from '../models/password-line.model';
import { checkPasswordRequirements } from './check-password-requirements.util';

/** The lines under a password being set (DEF-FLD-04): each requirement in words, met or not. */
export function listPasswordLines(password: string): PasswordLine[] {
  const met = checkPasswordRequirements(password);
  return PASSWORD_LINE_ORDER.map(requirement => ({
    requirement,
    text: PASSWORD_LINE_TEXT[requirement],
    met: met[requirement],
  }));
}
