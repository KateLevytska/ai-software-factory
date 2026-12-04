import { submit, type FieldTree } from '@angular/forms/signals';

/**
 * Submits a Signal Form the way every form of the product does: `submit` marks every field touched,
 * so an invalid form shows its errors and goes no further, and `emit` runs only for a valid one.
 * Answers whether the form was valid.
 */
export function submitValidForm<T>(form: FieldTree<T>, emit: () => void): Promise<boolean> {
  return submit(form, async () => {
    emit();
    return undefined;
  });
}
