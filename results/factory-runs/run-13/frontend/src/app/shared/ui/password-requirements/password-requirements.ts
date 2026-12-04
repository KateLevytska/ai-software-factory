import { Component, computed, input } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';
import { listPasswordLines } from '@shared/utils/list-password-lines.util';
import {
  PASSWORD_REQUIREMENTS_PARTS,
  PASSWORD_REQUIREMENTS_TEXT,
} from './password-requirements.constants';

/**
 * The live list under a password being set (`ht-password-requirements`, DEF-FLD-04): uppercase,
 * lowercase, digit, special character and the length. Each line is met (`data-met`, a check mark) or
 * not (a cross) — a shape, not only a colour — and changes with the password it is given.
 */
@Component({
  selector: 'ht-password-requirements',
  imports: [Icon],
  templateUrl: './password-requirements.html',
  host: { class: 'contents' },
})
export class PasswordRequirements {
  readonly password = input('');

  protected readonly text = PASSWORD_REQUIREMENTS_TEXT;
  protected readonly parts = PASSWORD_REQUIREMENTS_PARTS;
  protected readonly lines = computed(() => listPasswordLines(this.password()));
}
