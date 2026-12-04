/** What a record's form shows of its save: the request runs, or failed in a way no field explains (the page's words; `null` while there is none). */
export interface FormSaveStatus {
  readonly pending: boolean;
  readonly failure: string | null;
}

/** A form that is not being saved. */
export const IDLE_SAVE_STATUS: FormSaveStatus = { pending: false, failure: null };
