import { CONFIRMATIONS } from './dialog-texts.ts';
import { JOURNEY_TEXT } from './customer-journey-texts.ts';
import { MENU_TEXT } from './popover-texts.ts';

const [CONFIRM_DIALOG, CANCEL_DIALOG] = CONFIRMATIONS;

/** The words of the front desk's answers, changes and new bookings, and of the bell (reception-booking.md §9, notifications.md §5). */
export const DESK_JOURNEY_TEXT = {
  confirmQuestion: CONFIRM_DIALOG.title,
  confirmAction: CONFIRM_DIALOG.act,
  callQuestion: 'Попросити зателефонувати?',
  callMenuItem: MENU_TEXT.actions[0],
  callAction: 'Попросити',
  rejectQuestion: 'Відхилити бронювання?',
  rejectMenuItem: MENU_TEXT.actions[1],
  rejectReasonLabel: 'Причина відмови',
  rejectAction: 'Відхилити',
  moreMenu: MENU_TEXT.trigger,
  cancelQuestion: CANCEL_DIALOG.title,
  cancelAction: CANCEL_DIALOG.act,
  changeAction: JOURNEY_TEXT.change,
  changeRoomStep: 'Змінити номер',
  detailsAction: 'Деталі',
  reasonPrefix: 'Причина: ',
  newBookingTitle: 'Нове бронювання',
  newBookingCreated: 'Бронювання створено',
  emptyBell: 'Сповіщень поки немає',
  changedMeanwhile: 'Бронювання вже змінилося',
  cancelBack: 'Назад',
  pinned: 'Закріплено',
} as const;

/** The title of each notification type in the bell, by the type the API sends (notifications.md §5). */
export const NOTIFICATION_TITLE = {
  BOOKING_CREATED_FOR_DESK: 'Нове бронювання',
  BOOKING_CREATED_BY_DESK: 'Для вас створено бронювання',
  BOOKING_CONFIRMED: 'Бронювання підтверджено',
  BOOKING_CALL_REQUESTED: 'Просимо зателефонувати',
  BOOKING_REJECTED: 'Бронювання відхилено',
  BOOKING_CHANGED_BY_DESK: 'Бронювання змінено рецепцією',
  BOOKING_CANCELLED_BY_DESK: 'Бронювання скасовано рецепцією',
} as const;

/** The notification types the API sends (contract `NotificationType`). */
export enum NotificationType {
  Created = 'BOOKING_CREATED',
  Changed = 'BOOKING_CHANGED',
  Cancelled = 'BOOKING_CANCELLED',
  Confirmed = 'BOOKING_CONFIRMED',
  CallRequested = 'BOOKING_CALL_REQUESTED',
  Rejected = 'BOOKING_REJECTED',
}

/** The name of the dialog with a booking's details on `/profile`: «Бронювання в «Готель»». */
export function buildBookingDialogName(hotelName: string): string {
  return `Бронювання в «${hotelName}»`;
}

/** The name of the bell's button while `count` notifications are unread. */
export function buildBellName(count: number): string {
  return `Сповіщення, непрочитаних: ${count}`;
}
