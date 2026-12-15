import { decodeHTML } from 'entities';
import { addMonths, format, startOfMonth } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import { PACIFIC, pacificDay } from '@/lib/pacific';
import { parseTimes, Screening } from './screenings';

export function calendarMonths(now: Date): string[] {
  const first = startOfMonth(toZonedTime(now, PACIFIC));
  return [0, 1, 2].map(offset => format(addMonths(first, offset), 'MM-yyyy'));
}

interface CalendarEvent {
  title?: string;
  structuredContent?: { startDate?: number };
  startDate?: number;
  assetUrl?: string;
  fullUrl?: string;
}

export function parseEvents(events: CalendarEvent[], origin: string): Screening[] {
  const screenings: Screening[] = [];
  let valid = 0;
  for (const event of events) {
    const timestamp = event?.structuredContent?.startDate ?? event?.startDate;
    if (typeof timestamp !== 'number' || !Number.isFinite(new Date(timestamp).getTime())) continue;
    if (typeof event.title !== 'string' || !event.title.trim()) continue;
    valid++;
    const label = decodeHTML(event.title).replace(/\s+/g, ' ').trim();
    if (/^(?:closed(?:$| for\b|\s*[~@])|private event\b|live music:|comedy:)/i.test(label)) continue;

    // Only split at a schedule, so titles containing @ or a colon survive.
    const separator = label.search(/[~@]\s*\.?\s*(?=\d|doors\b|(?:first )?film\b)|:(?=\s*doors\b)/i);
    const title = (separator < 0 ? label : label.slice(0, separator)).trim();
    if (!title) continue;
    const schedule = separator < 0 ? '' : label.slice(separator);
    const filmTime = schedule.match(/\b(?:film|movie|screening|show)\s+(?:at|@)\s*(.+)/i);
    // Doors, DJ sets and Q&As are not additional screenings.
    const times = filmTime?.[1] ?? (/\bdoors\b/i.test(schedule) ? '' : schedule);
    const starts = parseTimes(pacificDay(timestamp), times);
    if (!starts.length) starts.push(new Date(timestamp));

    const path = event.fullUrl?.startsWith('/') && !event.fullUrl.startsWith('//')
      ? event.fullUrl : '/calendar';
    for (const startTime of starts) {
      screenings.push({ title, startTime, ticketUrl: origin + path, posterUrl: event.assetUrl });
    }
  }
  if (events.length && !valid) throw new Error('No recognizable calendar events');
  return screenings;
}

export async function fetchMonth(origin: string, collectionId: string, month: string) {
  const query = new URLSearchParams({ month, collectionId });
  const response = await fetch(`${origin}/api/open/GetItemsByMonth?${query}`, {
    signal: AbortSignal.timeout(8000), cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Calendar returned HTTP ${response.status}`);
  const events = await response.json();
  if (!Array.isArray(events)) throw new Error('Expected a calendar event list');
  return parseEvents(events, origin);
}
