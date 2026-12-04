import { describe, it, expect } from 'vitest';
import { BookingStatus } from '@shared/api/generated/api-models';
import { buildDeskBooking } from '../../../testing/desk-fixture';
import { DeskAction } from '../models/desk-action.enum';
import { listDeskActions } from './list-desk-actions.util';

describe('listDeskActions', () => {
  const cases = [
    {
      status: BookingStatus.Requested,
      canChange: true,
      buttons: [DeskAction.Confirm],
      menu: [DeskAction.Reject, DeskAction.RequestCall],
    },
    {
      status: BookingStatus.NeedsCall,
      canChange: true,
      buttons: [DeskAction.Cancel, DeskAction.Change, DeskAction.Confirm],
      menu: [DeskAction.Reject],
    },
    {
      status: BookingStatus.NeedsCall,
      canChange: false,
      buttons: [DeskAction.Confirm],
      menu: [DeskAction.Reject],
    },
    {
      status: BookingStatus.Confirmed,
      canChange: true,
      buttons: [DeskAction.Cancel, DeskAction.Change],
      menu: [],
    },
    { status: BookingStatus.Confirmed, canChange: false, buttons: [], menu: [] },
    { status: BookingStatus.InProgress, canChange: false, buttons: [], menu: [] },
    { status: BookingStatus.Completed, canChange: false, buttons: [], menu: [] },
    { status: BookingStatus.Rejected, canChange: false, buttons: [], menu: [] },
    { status: BookingStatus.Cancelled, canChange: false, buttons: [], menu: [] },
  ];

  it.each(cases)(
    'F-08 AC-3: a $status booking (may change: $canChange) offers its own actions @BKG-DESK-001',
    ({ status, canChange, buttons, menu }) => {
      expect(listDeskActions(buildDeskBooking({ status, canChange }))).toEqual({ buttons, menu });
    }
  );
});
