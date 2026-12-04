// What a test asks of the worker: the next deliveries to an address fail (`POST /test/delivery-failures`),
// so a black-box test sees the retry. The count lives in the process, like the stub mailer's log.

export interface DeliveryFailures {
  /** The next `times` deliveries to the address fail; 0 clears it. */
  failNext(email: string, times: number): void;
  /** True, and one failure fewer, while the address has failures left. */
  takeFailure(email: string): boolean;
}

export function createDeliveryFailures(): DeliveryFailures {
  const remaining = new Map<string, number>();
  return {
    failNext(email, times) {
      remaining.set(email.toLowerCase(), times);
    },
    takeFailure(email) {
      const key = email.toLowerCase();
      const left = remaining.get(key) ?? 0;
      if (left <= 0) return false;
      remaining.set(key, left - 1);
      return true;
    },
  };
}
