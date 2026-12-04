// FE-STRUCT-10: three exported functions in one util file (run-8: a template's to-iso-date.util.ts).
export function toIsoDate(day: Date): string {
  return day.toISOString().slice(0, 10);
}

export function fromIsoDate(text: string): Date {
  return new Date(text);
}

export const formatShownDate = (text: string): string => text;
