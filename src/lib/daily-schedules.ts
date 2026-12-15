import type { MovieSchedule } from '@/types/movie';
import { pacificDay } from './pacific';

// Use the same day and ordering for the calendar grid and the detail cards.
export function dailySchedules(schedules: MovieSchedule[]) {
  const days = new Map<string, MovieSchedule[]>();
  for (const schedule of schedules) {
    const byDay = new Map<string, MovieSchedule>();
    for (const showtime of schedule.showtimes) {
      const day = pacificDay(showtime.startTime);
      if (!byDay.has(day)) {
        const entry = { ...schedule, showtimes: [] };
        byDay.set(day, entry);
        if (!days.has(day)) days.set(day, []);
        days.get(day)!.push(entry);
      }
      byDay.get(day)!.showtimes.push(showtime);
    }
  }
  for (const entries of days.values()) {
    for (const entry of entries) {
      entry.showtimes.sort((a, b) => +new Date(a.startTime) - +new Date(b.startTime));
    }
    entries.sort((a, b) => +new Date(a.showtimes[0].startTime) - +new Date(b.showtimes[0].startTime));
  }
  return days;
}
