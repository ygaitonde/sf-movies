import { JSDOM } from 'jsdom';
import { parseTimes, Screening } from './screenings';

const calendar = 'https://roxie.com/calendar/';

export async function fetchRoxie() {
  const response = await fetch(calendar, { signal: AbortSignal.timeout(8000), cache: 'no-store' });
  if (!response.ok) throw new Error(`Roxie returned HTTP ${response.status}`);
  return parseRoxieHTML(await response.text());
}

export function parseRoxieHTML(html: string): Screening[] {
  const document = JSDOM.fragment(html);
  const screenings: Screening[] = [];
  for (const month of document.querySelectorAll('[id^="full-month-"]')) {
    const yearMonth = month.id.match(/^full-month-(\d{4}-\d{2})$/)?.[1];
    if (!yearMonth) continue;
    for (const day of month.querySelectorAll('.calendar-day-item')) {
      const number = day.querySelector('.calendar-day')?.textContent?.trim();
      if (!number || !/^\d{1,2}$/.test(number)) continue;
      const date = `${yearMonth}-${number.padStart(2, '0')}`;
      for (const film of day.querySelectorAll('.film')) {
        const title = film.querySelector('.film-title')?.textContent?.trim();
        if (!title) continue;
        const href = film.querySelector('a[href*="/film/"]')?.getAttribute('href');
        const ticketUrl = new URL(href || calendar, calendar);
        if (ticketUrl.origin !== 'https://roxie.com') continue;
        for (const element of film.querySelectorAll('.film-showtime')) {
          for (const startTime of parseTimes(date, element.textContent ?? '')) {
            screenings.push({ title, startTime, ticketUrl: ticketUrl.href });
          }
        }
      }
    }
  }
  if (!screenings.length) throw new Error('No recognizable Roxie showtimes');
  return screenings;
}

// The series page also includes undated films. Only the calendar has actual
// screening times. Old film URL slugs can outlive a change of venue.
export function forRoxieVenue(screenings: Screening[], newPeople: boolean) {
  const prefix = /^new people(?: cinema)?\s*:\s*/i;
  return screenings
    .filter(show => prefix.test(show.title) === newPeople)
    .map(show => ({ ...show, title: show.title.replace(prefix, '') }));
}
