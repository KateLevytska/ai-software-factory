import { describe, it, expect } from 'vitest';
import { DeskAction } from '@shared/api/generated/api-models';
import { splitDeskActions } from './split-desk-actions.util';

const { Confirm, Change, Cancel, RequestCall, Reject } = DeskAction;

describe('splitDeskActions', () => {
  it('F-29 AC-3: a booking waiting for its answer has «Підтвердити», and «Ще» holds the call and the rejection', () => {
    expect(splitDeskActions([Confirm, RequestCall, Reject])).toEqual({
      buttons: [Confirm],
      menu: [RequestCall, Reject],
    });
  });

  it('F-29 AC-3: a booking that needs a call has the answer and the change, and «Ще» holds the rejection and the cancellation', () => {
    expect(splitDeskActions([Confirm, Change, Reject, Cancel])).toEqual({
      buttons: [Confirm, Change],
      menu: [Reject, Cancel],
    });
  });

  it('F-29 AC-3: a confirmed booking has the change and the cancellation as buttons and no menu', () => {
    expect(splitDeskActions([Change, Cancel])).toEqual({ buttons: [Change, Cancel], menu: [] });
  });

  it('F-29 AC-3: a booking the API offers nothing for has no action', () => {
    expect(splitDeskActions([])).toEqual({ buttons: [], menu: [] });
  });
});
