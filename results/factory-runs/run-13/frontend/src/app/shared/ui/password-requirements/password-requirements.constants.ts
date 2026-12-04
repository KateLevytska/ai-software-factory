/** Texts of `ht-password-requirements` (FE-TEXT-01), in the language of `identity.locale`. */
export const PASSWORD_REQUIREMENTS_TEXT = {
  listName: 'Вимоги до пароля',
} as const;

/** The classes of the parts of `ht-password-requirements`, as its template draws them (FE-UI-05). */
export const PASSWORD_REQUIREMENTS_PARTS = {
  list: 'flex flex-col gap-1 text-body-sm text-text-secondary',
  line: 'flex items-center gap-2 data-[met]:text-text',
  icon: 'size-4',
} as const;
