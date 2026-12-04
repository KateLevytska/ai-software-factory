import { PhotoProblem } from './photo-problem.enum';

/** What the profile card says (FE-TEXT-01: from the page's texts). */
export interface ProfileCardTexts {
  readonly changePhoto: string;
  readonly photoHint: string;
  readonly photoProblems: Readonly<Record<PhotoProblem, string>>;
  readonly emailConfirmed: string;
  readonly emailPending: string;
}
