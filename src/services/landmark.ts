import { addDays } from 'date-fns';
import { fromZonedTime } from 'date-fns-tz';
import { PACIFIC, pacificDay } from '@/lib/pacific';
import { Screening } from './screenings';

const api = 'https://www.landmarktheatres.com/api/gatsby-source-boxofficeapi';
const cinema = 'X00U8';
const venueUrl = 'https://www.landmarktheatres.com/our-locations/x00u8-landmark-opera-plaza-cinema-san-francisco/';

type Session = {
  startsAt: string;
  data?: { ticketing?: { urls?: string[] }[] };
};
type Schedule = Record<string, Record<string, Session[]>>;
type Film = { id: string; title: string; runtime?: number; poster?: string };

export function parseLandmark(schedule: Schedule, films: Film[]): Screening[] {
  const screenings: Screening[] = [];
  for (const film of films) {
    const sessions = Object.values(schedule[film.id] ?? {}).flat();
    for (const session of sessions) {
      if (!session.startsAt || !film.title) continue;
      const startTime = fromZonedTime(session.startsAt, PACIFIC);
      if (!Number.isFinite(startTime.getTime())) continue;
      const link = session.data?.ticketing?.[0]?.urls?.[0];
      screenings.push({
        title: film.title, startTime, posterUrl: film.poster,
        duration: film.runtime ? Math.round(film.runtime / 60) : undefined,
        ticketUrl: link?.startsWith('https://booking.landmarktheatres.com/') ? link : venueUrl,
      });
    }
  }
  if (Object.keys(schedule).length && !screenings.length) throw new Error('Unrecognized Landmark schedule');
  return screenings;
}

async function request(path: string, params: URLSearchParams) {
  const response = await fetch(`${api}/${path}?${params}`, {
    cache: 'no-store', signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Landmark returned HTTP ${response.status}`);
  return response.json();
}

export async function fetchLandmark() {
  const today = new Date();
  const params = new URLSearchParams({
    from: pacificDay(today) + 'T00:00:00',
    theaters: JSON.stringify({ id: cinema, timeZone: PACIFIC }),
    to: pacificDay(addDays(today, 90)) + 'T00:00:00',
  });
  const schedule: Schedule = (await request('schedule', params))[cinema]?.schedule;
  if (!schedule) throw new Error('Missing Opera Plaza schedule');
  const ids = Object.keys(schedule);
  if (!ids.length) return [];
  const query = new URLSearchParams({ basic: 'false', castingLimit: '3' });
  ids.forEach(id => query.append('ids', id));
  return parseLandmark(schedule, await request('movies', query));
}
