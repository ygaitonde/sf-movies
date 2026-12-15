import { APIResponse, FilterOptions, MovieSchedule, Theater, TheaterChain } from '@/types/movie';
import { cacheService, CACHE_KEYS } from '@/lib/cache';
import { fetchRoxie, forRoxieVenue } from './roxie-parser';
import { calendarMonths, fetchMonth } from './squarespace';
import { fetchLee, fetchSpecials } from './lee';
import { fetchLandmark } from './landmark';
import { groupScreenings, Screening } from './screenings';

const roxie: Theater = {
  id: 'roxie-sf', name: 'Roxie Theater', chain: TheaterChain.ROXIE,
  address: '3117 16th St, San Francisco, CA 94103',
  location: { latitude: 37.7649, longitude: -122.4200 },
};

const newPeople: Theater = {
  id: 'new-people-sf', name: 'New People Cinema', chain: TheaterChain.NEW_PEOPLE,
  address: '1746 Post Street, San Francisco, CA 94115',
  location: { latitude: 37.7855879, longitude: -122.4305895 },
};

const calendars = [
  {
    theater: {
      id: 'balboa-sf', name: 'Balboa Theater', chain: TheaterChain.BALBOA,
      address: '3630 Balboa Street, San Francisco, CA 94121',
      location: { latitude: 37.7759, longitude: -122.4980 },
    },
    origin: 'https://www.balboamovies.com',
    collectionId: '616e03c4b792dc0e9cf140e7',
  },
  {
    theater: {
      id: 'vogue-sf', name: 'Vogue Theater', chain: TheaterChain.VOGUE,
      address: '3290 Sacramento Street, San Francisco, CA 94115',
      location: { latitude: 37.7883, longitude: -122.4525 },
    },
    origin: 'https://www.voguemovies.com',
    collectionId: '616e04d8e4d9fb14d6cd620d',
  },
  {
    theater: {
      id: 'fourstar-sf', name: '4-Star Theater', chain: TheaterChain.FOURSTAR,
      address: '2200 Clement Street, San Francisco, CA 94121',
      location: { latitude: 37.7825, longitude: -122.4814 },
    },
    origin: 'https://www.4-star-movies.com',
    collectionId: '616e05fa520d8e7b1cd0ae3d',
  },
];

const landmark: Theater = {
  id: 'opera-plaza-sf', name: 'Landmark Opera Plaza Cinema', chain: TheaterChain.LANDMARK,
  address: '601 Van Ness Avenue, San Francisco, CA 94102',
  location: { latitude: 37.781386, longitude: -122.421406 },
};
const presidio: Theater = {
  id: 'presidio-sf', name: 'Presidio Theatre', chain: TheaterChain.PRESIDIO,
  address: '2340 Chestnut Street, San Francisco, CA 94123',
  location: { latitude: 37.800377, longitude: -122.441968 },
};
const marina: Theater = {
  id: 'marina-sf', name: 'Marina Theatre', chain: TheaterChain.MARINA,
  address: '2149 Chestnut Street, San Francisco, CA 94123',
  location: { latitude: 37.800354, longitude: -122.438612 },
};

const theaters = [roxie, ...calendars.map(calendar => calendar.theater), newPeople, landmark, presidio, marina];

async function cachedFeed<T>(key: string, load: () => Promise<T>) {
  const cached = cacheService.get<T>(key);
  if (cached) return cached;
  const screenings = await load();
  cacheService.set(key, screenings, 1800);
  return screenings;
}

export class TheaterService {
  async getMovieSchedules(
    date: Date,
    filters?: FilterOptions
  ): Promise<APIResponse<MovieSchedule[]>> {
    const months = calendarMonths(date);
    const selected = theaters.filter(t => !filters?.theaters?.length || filters.theaters.includes(t.chain));
    let sharedCalendar: Promise<Screening[]> | undefined;
    let lee: ReturnType<typeof fetchLee> | undefined;

    function requestsFor(theater: Theater): Promise<Screening[]>[] {
      const { chain } = theater;
      switch (chain) {
        case TheaterChain.ROXIE:
        case TheaterChain.NEW_PEOPLE:
          sharedCalendar ??= cachedFeed(CACHE_KEYS.SHOWTIMES('all', TheaterChain.ROXIE), fetchRoxie);
          return [sharedCalendar.then(shows => forRoxieVenue(shows, chain === TheaterChain.NEW_PEOPLE))];
        case TheaterChain.LANDMARK:
          return [cachedFeed(CACHE_KEYS.SHOWTIMES('all', chain), fetchLandmark)];
        case TheaterChain.PRESIDIO:
        case TheaterChain.MARINA: {
          const venue = chain === TheaterChain.PRESIDIO ? 'presidio' : 'marina';
          lee ??= cachedFeed(CACHE_KEYS.SHOWTIMES('all', 'lee'), fetchLee);
          return [
            lee.then(shows => shows[venue]),
            cachedFeed(CACHE_KEYS.SHOWTIMES('specials', chain), () => fetchSpecials(venue)),
          ];
        }
        default: {
          const source = calendars.find(c => c.theater.chain === chain)!;
          return months.map(month => cachedFeed(CACHE_KEYS.SHOWTIMES(month, chain),
            () => fetchMonth(source.origin, source.collectionId, month)));
        }
      }
    }

    const results = await Promise.all(selected.map(async theater => {
      const requests = requestsFor(theater);
      const pages = await Promise.allSettled(requests);
      const screenings = pages.flatMap((page, index) => {
        if (page.status === 'fulfilled') return page.value;
        console.error('Calendar unavailable', theater.name, index, page.reason);
        return [];
      });
      return {
        schedules: groupScreenings(theater, screenings),
        incomplete: pages.some(p => p.status === 'rejected'),
        name: theater.name,
      };
    }));
    const data = results.flatMap(result => result.schedules);
    const missing = results.filter(result => result.incomplete).map(result => result.name);
    return {
      data,
      success: data.length > 0 || missing.length === 0,
      error: missing.length ? `Some showtimes could not be loaded for ${missing.join(', ')}.` : undefined,
      timestamp: new Date(),
    };
  }

  async getTheaters(chain?: TheaterChain): Promise<APIResponse<Theater[]>> {
    return {
      data: theaters.filter(t => !chain || t.chain === chain),
      success: true,
      timestamp: new Date(),
    };
  }
}

export const theaterService = new TheaterService();
