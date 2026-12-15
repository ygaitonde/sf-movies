import { parse as readCsv } from 'csv-parse/sync';
import { eachDayOfInterval, format, isWeekend, parse } from 'date-fns';
import { JSDOM } from 'jsdom';
import { pacificDay } from '@/lib/pacific';
import { parseTimes, Screening } from './screenings';

// Public showtime sheet embedded on both Lee Neighborhood Theatres pages.
const sheet = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQtvWc3m8YCrAoPg_k36qcvfNzyn_7wQ8Mdyxveu4hZKIF27fNkbo1ibURLaUEhyG6iEwcFQvXOl54R/pub?gid=0&single=true&output=csv';
const slugs = { presidio: 'presidio-theatre-aacfs', marina: 'marina-theatre-aauvr' };
type Venue = keyof typeof slugs;
type Row = Record<string, string>;

function sheetDate(text: string) {
  return parse(text, text.includes('/') ? 'M/d/yyyy' : 'yyyy-MM-dd', new Date());
}

export function parseLee(csv: string) {
  const rows: Row[] = readCsv(csv, { columns: true, bom: true, skip_empty_lines: true, trim: true });
  const result: Record<Venue, Screening[]> = { marina: [], presidio: [] };
  const exceptions = new Map<string, { row: Row; day: Date; span: number; venue: Venue }>();
  const durations = new Map<string, number>();
  for (const row of rows) {
    const venue = row.Theater?.toLowerCase();
    if ((venue !== 'marina' && venue !== 'presidio') || !row.Film) continue;
    const title = row.Film.toLowerCase();
    const runtime = row.Runtime?.match(/(\d+)h\s*(\d+)m/);
    if (runtime) durations.set(title, Number(runtime[1]) * 60 + Number(runtime[2]));
    const start = sheetDate(row['First day'] ?? '');
    const end = sheetDate(row['Last day'] ?? '');
    const span = end.getTime() - start.getTime();
    if (!Number.isFinite(span) || span < 0 || span > 366 * 86400000) continue;
    // Lee gives the shortest covering range priority, even for a day off.
    for (const day of eachDayOfInterval({ start, end })) {
      const key = `${venue}:${title}:${day.getTime()}`;
      if (span < (exceptions.get(key)?.span ?? Infinity)) exceptions.set(key, { row, day, span, venue });
    }
  }
  for (const { row, day, venue } of exceptions.values()) {
    const date = format(day, 'yyyy-MM-dd');
    const hours = row[isWeekend(day) ? 'Sat and Sun times' : 'Mon to Fri times'];
    for (const hour of hours.split(',')) {
      // Unmarked times on the Lee calendar are afternoon/evening shows.
      const time = /[ap]m/i.test(hour) ? hour : hour + ' PM';
      for (const startTime of parseTimes(date, time)) {
        result[venue].push({
          title: row.Film, startTime, duration: durations.get(row.Film.toLowerCase()),
          ticketUrl: `https://www.fandango.com/${slugs[venue]}/theater-page?date=${date}`,
        });
      }
    }
  }
  if (!result.marina.length && !result.presidio.length) throw new Error('No Lee listings');
  return result;
}

export async function fetchLee() {
  const response = await fetch(sheet, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Lee schedule returned HTTP ${response.status}`);
  return parseLee(await response.text());
}

export function parseSpecials(html: string, today: string): Screening[] {
  const screenings: Screening[] = [];
  const document = JSDOM.fragment(html);
  for (const section of document.querySelectorAll('section[data-section-id]')) {
    if (!/special screenings/i.test(section.querySelector('h4')?.textContent ?? '')) continue;
    const titles = [...section.querySelectorAll('h3')];
    const links = [...section.querySelectorAll('a')].filter(a => a.textContent?.trim().toLowerCase() === 'tickets');
    const dates = [...section.querySelectorAll('p')].map(p =>
      p.textContent?.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s*[-–]\s*(\d{1,2}:\d{2}\s*[ap]m)/i)
    ).filter(Boolean);
    if (dates.length !== titles.length || links.length !== titles.length) continue;
    dates.forEach((match, i) => {
      const title = titles[i].textContent?.trim();
      const ticketUrl = links[i].getAttribute('href');
      if (!match || !title || !ticketUrl?.startsWith('https://')) return;
      const [, month, day, year, time] = match;
      const current = Number(today.slice(0, 4));
      const monthDiff = Number(month) - Number(today.slice(5, 7));
      const inferred = current + (monthDiff < -6 ? 1 : monthDiff > 6 ? -1 : 0);
      const date = `${year ?? inferred}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
      for (const startTime of parseTimes(date, time)) screenings.push({ title, startTime, ticketUrl });
    });
  }
  return screenings;
}

export async function fetchSpecials(venue: Venue) {
  const response = await fetch(`https://www.lntsf.com/${venue}-theatre`, {
    cache: 'no-store', signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Lee specials returned HTTP ${response.status}`);
  return parseSpecials(await response.text(), pacificDay(new Date()));
}
