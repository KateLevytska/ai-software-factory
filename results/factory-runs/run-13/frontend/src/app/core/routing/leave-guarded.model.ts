/** A page that may hold unsaved changes: the router asks it before the person leaves (AC-5). */
export interface LeaveGuarded {
  /** True when the page may be left now, or the answer of the question it asks first. */
  confirmLeave(): boolean | Promise<boolean>;
}
