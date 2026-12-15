import assert from 'node:assert/strict';
import test from 'node:test';
import { dailySchedules } from '../src/lib/daily-schedules';
import { cacheService } from '../src/lib/cache';
import { parseRoxieHTML } from '../src/services/roxie-parser';
import { calendarMonths, parseEvents } from '../src/services/squarespace';
import { theaterService } from '../src/services/theater-service';
import { TheaterChain } from '../src/types/movie';

const origin = 'https://www.voguemovies.com';
const startDate = Date.parse('2026-12-16T00:30:00.000Z');
const event = {
  title: 'The Polar Express ~ 4:30 PM &amp; 7:30 PM (in Digital 3D)',
  structuredContent: { startDate },
  fullUrl: '/calendar-of-events/polar-express',
};

test('reads nested dates, decodes entities and keeps every screening on the SF day', () => {
  const shows = parseEvents([{ ...event, title: 'A &amp; B ~ 1 PM, 4:30 PM &amp; 7 PM' }], origin);
  assert.deepEqual(shows.map(s => s.startTime.toISOString()), [
    '2026-12-15T21:00:00.000Z', '2026-12-16T00:30:00.000Z', '2026-12-16T03:00:00.000Z',
  ]);
  assert.ok(shows.every(s => s.title === 'A & B' && s.ticketUrl === origin + event.fullUrl));
});

test('handles a legacy event, daylight time, noon, midnight and timestamp fallback', () => {
  const summer = Date.parse('2026-07-02T02:00:00Z');
  const shows = parseEvents([
    { title: 'Legacy @ 12 AM & 12 PM', startDate: summer },
    { title: 'No listed hours', startDate: summer },
    { title: 'Invalid', startDate: NaN },
  ], origin);
  assert.deepEqual(shows.map(s => s.startTime.toISOString()), [
    '2026-07-01T07:00:00.000Z', '2026-07-01T19:00:00.000Z', '2026-07-02T02:00:00.000Z',
  ]);
  assert.throws(() => parseEvents([{ title: 'Broken feed' }], origin));
});

test('uses the film time and excludes explicit closures and concerts', () => {
  const shows = parseEvents([
    { ...event, title: 'Film ~ Doors at 6 PM, Q&amp;A at 7 PM, Film at 7:30 PM' },
    { ...event, title: 'NYE: Doors at 9 PM/First Film at 10 PM' },
    { ...event, title: 'Closed for a Private Event ~ 7 PM' },
    { ...event, title: 'LIVE MUSIC: Band ~ Doors at 7 PM &amp; Music at 8 PM' },
  ], origin);
  assert.deepEqual(shows.map(s => [s.title, s.startTime.toISOString()]), [
    ['Film', '2026-12-16T03:30:00.000Z'], ['NYE', '2026-12-16T06:00:00.000Z'],
  ]);
});

test('keeps all Roxie times and never invents a time for TBA', () => {
  const shows = parseRoxieHTML(`<div id="full-month-2026-12">
    <div class="calendar-day-item"><span class="calendar-day">5</span>
    <span class="film"><a href="/film/minotaur/"><p class="film-title">Minotaur</p></a>
    <span class="film-showtime">1:00 pm</span><span class="film-showtime">5:30 pm</span>
    <span class="film-showtime">TBA</span></span></div></div>`);
  assert.deepEqual(shows.map(s => s.startTime.toISOString()), [
    '2026-12-05T21:00:00.000Z', '2026-12-06T01:30:00.000Z',
  ]);
  assert.equal(shows[1].ticketUrl, 'https://roxie.com/film/minotaur/');
});

test('uses Pacific months at New Year', () => {
  assert.deepEqual(calendarMonths(new Date('2027-01-01T07:30Z')), ['12-2026', '01-2027', '02-2027']);
});

test('isolates failed months, retries them and collapses overlapping calendar entries', async t => {
  cacheService.flush();
  t.after(() => cacheService.flush());
  const requests: string[] = [];
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    const url = new URL(input);
    requests.push(url.searchParams.get('month')!);
    if (requests.length === 1) return new Response('', { status: 503 });
    return Response.json([event]);
  });
  const get = () => theaterService.getMovieSchedules(new Date(startDate), { theaters: [TheaterChain.VOGUE] });
  const partial = await get();
  assert.match(partial.error!, /Vogue/);
  assert.equal(partial.data.length, 1);
  const full = await get();
  assert.equal(full.error, undefined);
  assert.deepEqual(requests, ['12-2026', '01-2027', '02-2027', '12-2026']);
  const days = dailySchedules(full.data);
  assert.deepEqual([...days.keys()], ['2026-12-15']);
  assert.equal(days.get('2026-12-15')![0].showtimes.length, 2);
});

test('shares the Roxie feed but assigns New People screenings to Japantown only', async t => {
  cacheService.flush();
  t.after(() => cacheService.flush());
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(`
    <div id="full-month-2026-12"><div class="calendar-day-item"><span class="calendar-day">20</span>
      <span class="film"><a href="/film/new-people-tokyo-godfathers/">
        <p class="film-title">New People: Tokyo Godfathers</p></a>
        <span class="film-showtime">1:45 pm</span><span class="film-showtime">4:00 pm</span></span>
      <span class="film"><p class="film-title">Another film</p>
        <span class="film-showtime">8:00 pm</span></span>
    </div></div>`));
  const get = (...theaters: TheaterChain[]) => theaterService.getMovieSchedules(new Date(startDate), { theaters });
  const all = await get(TheaterChain.ROXIE, TheaterChain.NEW_PEOPLE);
  assert.equal(all.data.length, 2);
  assert.deepEqual((await get(TheaterChain.ROXIE)).data.map(s => s.movie.title), ['Another film']);
  const { data } = await get(TheaterChain.NEW_PEOPLE);
  assert.equal(request.mock.callCount(), 1);
  assert.equal(data.length, 1);
  assert.equal(data[0].movie.title, 'Tokyo Godfathers');
  assert.match(data[0].theater.address, /1746 Post Street/);
  assert.equal(data[0].showtimes.length, 2);
  assert.equal(data[0].showtimes[0].ticketUrl, 'https://roxie.com/film/new-people-tokyo-godfathers/');
});
