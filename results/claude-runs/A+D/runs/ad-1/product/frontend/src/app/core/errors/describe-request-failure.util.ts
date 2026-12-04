import { AppError } from './app-error.model';
import { FailureTexts } from './failure-texts.model';

/**
 * The page's text for a failed request (FE-ERR-05): by the rule the server named, else by the
 * status, else the page's general text (run-8: the same choice was written five times).
 */
export function describeRequestFailure(error: AppError, texts: FailureTexts): string {
  if (texts.serverWordsFor?.includes(error.status)) return error.message;
  const byRule = error.rule ? texts.byRule?.[error.rule] : undefined;
  return byRule ?? texts.byStatus?.[error.status] ?? texts.fallback;
}
