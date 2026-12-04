/** What a record's form page shows: the record is being read, is not there, could not be read, or its form (UC-19, UC-20). */
export enum FormView {
  Loading = 'loading',
  NotFound = 'not-found',
  Error = 'error',
  Form = 'form',
}
