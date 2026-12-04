import type { DeskAction } from '@shared/api/generated/api-models';
import { ANSWER_ENDPOINTS } from '../models/answer.constants';
import type { AnswerAction } from '../models/desk.model';

/** Whether a card's action ends in a question of its own (confirm, ask for a call, reject, cancel), not a change, which has a page. */
export function isAnswerAction(action: DeskAction): action is AnswerAction {
  return Object.hasOwn(ANSWER_ENDPOINTS, action);
}
