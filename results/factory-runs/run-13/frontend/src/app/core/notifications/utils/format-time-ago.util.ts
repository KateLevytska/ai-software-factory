import { NOTIFICATIONS_CONFIG } from '../notifications.config';
import { NOTIFICATIONS_TEXT } from '../notifications.constants';

/** «5 хв тому», «вчора»: how long ago a moment was, in the largest whole unit; under a minute «щойно». */
export function formatTimeAgo(moment: string, now: Date, locale: string): string {
  const elapsed = now.getTime() - new Date(moment).getTime();
  const step = NOTIFICATIONS_CONFIG.agoUnits.find(candidate => elapsed >= candidate.ms);
  if (!step) return NOTIFICATIONS_TEXT.justNow;
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  return format.format(-Math.floor(elapsed / step.ms), step.unit);
}
