import type { AgentQuestion, ApprovalFact } from '@contracts';
import type { QuestionViewModel } from '@shared/models/approval.model';

const LEADING_ID = /^([A-Z]{1,3}-\d+)\b/;
const IDS = /\b[A-Z]{1,3}-\d+\b/g;

/**
 * The questions of an approval card with their answers so far, the chosen option and what the
 * ids in their text refer to, resolved from the facts of the card (run-3, case 5).
 */
export function buildApprovalQuestions(
  questions: readonly AgentQuestion[],
  facts: readonly ApprovalFact[],
  answers: Readonly<Record<string, string>>
): QuestionViewModel[] {
  const known = mapFactsById(facts);
  return questions.map(question => {
    const answer = answers[question.id] ?? '';
    return {
      ...question,
      mentions: findMentions(question.text, known),
      answer,
      options: (question.options ?? []).map(option => ({ option, chosen: answer === option })),
    };
  });
}

/** Fact items that start with an id (`F-03 Sign-in page`), by that id. */
function mapFactsById(facts: readonly ApprovalFact[]): ReadonlyMap<string, string> {
  const items = facts.flatMap(fact => fact.items);
  const pairs = items.map(item => [LEADING_ID.exec(item)?.[1] ?? '', item] as const);
  return new Map(pairs.filter(([id]) => id !== ''));
}

/** The fact items for the ids a question's text mentions, once each. */
function findMentions(text: string, known: ReadonlyMap<string, string>): string[] {
  const ids = [...new Set(text.match(IDS) ?? [])];
  return ids.map(id => known.get(id) ?? '').filter(item => item !== '');
}
