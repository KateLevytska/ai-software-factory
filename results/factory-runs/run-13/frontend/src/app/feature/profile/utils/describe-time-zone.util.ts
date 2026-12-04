const OFFSET_PART = 'timeZoneName';

/** A time zone as its offset at a moment, worded by the locale («GMT+2»): the offset is what moves a date, and the city's English name is no Ukrainian word. */
export function describeTimeZone(timeZone: string, at: Date, locale: string): string {
  const parts = new Intl.DateTimeFormat(locale, {
    timeZone,
    timeZoneName: 'shortOffset',
  }).formatToParts(at);
  return parts.find(part => part.type === OFFSET_PART)?.value ?? timeZone;
}
