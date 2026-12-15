import assert from 'node:assert/strict';
import test from 'node:test';
import { parseLandmark } from '../src/services/landmark';
import { parseLee, parseSpecials } from '../src/services/lee';

test('Lee distinguishes theaters, weekdays, weekends, and single-day overrides', () => {
  const shows = parseLee(`Theater,Film,First day,Last day,Mon to Fri times,Sat and Sun times,Runtime
Marina,"Film, One",2026-12-11,2026-12-15,"5:00, 7:30",12:15,1h 45m
Marina,"Film, One",12/15/2026,12/15/2026,8:10,,
Presidio,"Film, One",2026-12-15,2026-12-15,4:50,,`);
  assert.equal(shows.marina.length, 7);
  assert.equal(shows.marina[2].startTime.toISOString(), '2026-12-12T20:15:00.000Z');
  assert.equal(shows.marina[6].startTime.toISOString(), '2026-12-16T04:10:00.000Z');
  assert.equal(shows.marina[6].duration, 105);
  assert.equal(shows.presidio.length, 1);
  assert.match(shows.presidio[0].ticketUrl, /presidio-theatre-.*date=2026-12-15/);
});

test('Lee specials infer January after December and keep external ticket links', () => {
  const specials = parseSpecials(`<section data-section-id="shows">
    <h4>Special screenings</h4><a href="https://example.org/event">Tickets</a>
    <p>TUE 1/26 - 8:00 PM</p><h3>High Ground</h3>
  </section>`, '2026-12-15');
  assert.equal(specials[0].startTime.toISOString(), '2027-01-27T04:00:00.000Z');
  assert.equal(specials[0].ticketUrl, 'https://example.org/event');
});

test('Landmark matches film IDs, local start times, runtime seconds and booking links', () => {
  const url = 'https://booking.landmarktheatres.com/launch/ticketing/example';
  const shows = parseLandmark({
    '42': { '2026-07-10': [
      { startsAt: '2026-07-10T19:45:00', data: { ticketing: [{ urls: [url] }] } },
    ] },
  }, [{ id: '42', title: 'A movie', runtime: 5400 }]);
  assert.equal(shows[0].duration, 90);
  assert.equal(shows[0].startTime.toISOString(), '2026-07-11T02:45:00.000Z');
  assert.equal(shows[0].ticketUrl, url);
});
