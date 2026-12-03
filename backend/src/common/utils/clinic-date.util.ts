export const DEFAULT_CLINIC_TIMEZONE = 'Asia/Kolkata';

const getPartsMap = (date: Date, timeZone: string) => {
  const safeTz = timeZone || DEFAULT_CLINIC_TIMEZONE;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === '24' ? '00' : map.hour,
    minute: map.minute,
    second: map.second,
  };
};

/**
 * Returns local clinic calendar date in `YYYY-MM-DD` for the given timezone (default `Asia/Kolkata`).
 * Prevents UTC midnight rollover bugs (00:00–05:29 IST).
 */
export function getClinicDateString(
  date: Date = new Date(),
  timeZone: string = DEFAULT_CLINIC_TIMEZONE,
): string {
  const p = getPartsMap(date, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

/**
 * Returns compact calendar date `YYYYMMDD` for invoice/receipt/follow-up prefixes in clinic timezone.
 */
export function getClinicCompactDate(
  date: Date = new Date(),
  timeZone: string = DEFAULT_CLINIC_TIMEZONE,
): string {
  const p = getPartsMap(date, timeZone);
  return `${p.year}${p.month}${p.day}`;
}

/**
 * Returns local clinic 24h time `HH:mm` in the given timezone (default `Asia/Kolkata`).
 */
export function getClinicTimeString(
  date: Date = new Date(),
  timeZone: string = DEFAULT_CLINIC_TIMEZONE,
): string {
  const p = getPartsMap(date, timeZone);
  return `${p.hour}:${p.minute}`;
}

/**
 * Returns local clinic 24h time `HH:mm:ss` in the given timezone.
 */
export function getClinicTimeWithSeconds(
  date: Date = new Date(),
  timeZone: string = DEFAULT_CLINIC_TIMEZONE,
): string {
  const p = getPartsMap(date, timeZone);
  return `${p.hour}:${p.minute}:${p.second}`;
}

/**
 * Computes 0=Sunday..6=Saturday deterministically from an ISO calendar date string `YYYY-MM-DD`,
 * independent of process OS timezone.
 */
export function getCalendarWeekday(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1)).getUTCDay();
}
