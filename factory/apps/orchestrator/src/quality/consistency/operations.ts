// A contract operation as the backlog and the gates name it: `POST /bookings`.
export const describeOperation = (operation: {
  readonly method: string;
  readonly path: string;
}): string => `${operation.method.toUpperCase()} ${operation.path}`;
