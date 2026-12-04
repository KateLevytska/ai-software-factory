/** Where the change of e-mail is: not open, asking the new e-mail, or asking the code sent to it (UC-12). */
export enum EmailChangeStep {
  Closed = 'closed',
  Email = 'email',
  Code = 'code',
}
