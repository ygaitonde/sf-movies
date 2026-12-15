import { formatInTimeZone } from 'date-fns-tz';

export const PACIFIC = 'America/Los_Angeles';

export function pacificDay(time: Date | number | string) {
  return formatInTimeZone(time, PACIFIC, 'yyyy-MM-dd');
}
