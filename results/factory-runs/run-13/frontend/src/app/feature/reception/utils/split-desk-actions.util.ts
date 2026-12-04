import { DeskAction } from '@shared/api/generated/api-models';

/** Where a card puts the actions the API offers: as buttons, or in the «Ще» menu. */
export interface SplitActions {
  readonly buttons: readonly DeskAction[];
  readonly menu: readonly DeskAction[];
}

const MENU_ALWAYS: readonly DeskAction[] = [DeskAction.RequestCall, DeskAction.Reject];
const BUTTON_ORDER: readonly DeskAction[] = [
  DeskAction.Confirm,
  DeskAction.Change,
  DeskAction.Cancel,
];

/**
 * The design's table of actions by state: the answer and the change are buttons, asking for a call
 * and rejecting wait in «Ще», and a cancellation goes there too while the booking still waits for
 * its confirmation (it is a button of its own once confirmed).
 */
export function splitDeskActions(actions: readonly DeskAction[]): SplitActions {
  const waits = actions.includes(DeskAction.Confirm);
  const isInMenu = (action: DeskAction) =>
    MENU_ALWAYS.includes(action) || (waits && action === DeskAction.Cancel);
  return {
    buttons: BUTTON_ORDER.filter(action => actions.includes(action) && !isInMenu(action)),
    menu: [...MENU_ALWAYS, DeskAction.Cancel].filter(
      action => actions.includes(action) && isInMenu(action)
    ),
  };
}
