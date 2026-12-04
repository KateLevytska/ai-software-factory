import { SelectOption, SelectOptionGroup } from '../models/select-option.model';

/** The options under their headings, in the order the headings first appear; an option with no group is listed under an empty heading. */
export function groupSelectOptions(options: readonly SelectOption[]): SelectOptionGroup[] {
  const itemsByLabel = new Map<string, SelectOption[]>();
  for (const option of options) {
    const label = option.group ?? '';
    itemsByLabel.set(label, [...(itemsByLabel.get(label) ?? []), option]);
  }
  return Array.from(itemsByLabel, ([label, items]) => ({ label, items }));
}
