import { fromZonedTime } from 'date-fns-tz';
import { PACIFIC } from '@/lib/pacific';
import { MovieSchedule, Theater } from '@/types/movie';

export interface Screening {
  title: string;
  startTime: Date;
  ticketUrl: string;
  posterUrl?: string;
  duration?: number;
}

export function parseTimes(day: string, text: string): Date[] {
  const matches = text.matchAll(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?m\b/gi);
  return Array.from(matches, ([, hours, minutes, period]) => {
    const hour = Number(hours) % 12 + (period.toLowerCase() === 'p' ? 12 : 0);
    return fromZonedTime(`${day}T${String(hour).padStart(2, '0')}:${minutes ?? '00'}:00`, PACIFIC);
  }).filter(time => Number.isFinite(time.getTime()));
}

export function groupScreenings(theater: Theater, screenings: Screening[]): MovieSchedule[] {
  const schedules = new Map<string, MovieSchedule>();
  const seen = new Set<string>();
  for (const { title, startTime, ticketUrl, posterUrl, duration } of screenings) {
    const movieId = title.toLowerCase().replace(/\s+/g, '-');
    // Adjacent calendar months can both contain the same late screening.
    const id = `${theater.id}-${movieId}-${startTime.getTime()}`;
    if (seen.has(id)) continue;
    seen.add(id);
    if (!schedules.has(movieId)) {
      schedules.set(movieId, {
        theater,
        movie: {
          id: movieId, title, genre: ['Independent'], rating: 'NR', duration: duration ?? 120,
          description: `Playing at ${theater.name}`, posterUrl,
        },
        showtimes: [],
      });
    }
    const schedule = schedules.get(movieId)!;
    schedule.showtimes.push({
      id, movieId, theaterId: theater.id, startTime, ticketUrl,
      endTime: new Date(startTime.getTime() + schedule.movie.duration * 60000),
      format: 'Standard',
    });
  }
  return Array.from(schedules.values());
}
