export interface Theater {
  id: string;
  name: string;
  address: string;
  chain: TheaterChain;
  location: {
    latitude: number;
    longitude: number;
  };
}

export interface Movie {
  id: string;
  title: string;
  genre: string[];
  rating: string;
  duration: number;
  description: string;
  posterUrl?: string;
  trailerUrl?: string;
}

export interface Showtime {
  id: string;
  movieId: string;
  theaterId: string;
  startTime: Date;
  endTime: Date;
  ticketUrl?: string;
  availableSeats?: number;
  format?: string; // IMAX, 3D, etc.
}

export interface MovieSchedule {
  theater: Theater;
  movie: Movie;
  showtimes: Showtime[];
}

export enum TheaterChain {
  ROXIE = 'ROXIE',
  BALBOA = 'BALBOA',
  VOGUE = 'VOGUE',
  FOURSTAR = '4-STAR',
  NEW_PEOPLE = 'NEW-PEOPLE',
  LANDMARK = 'LANDMARK',
  PRESIDIO = 'PRESIDIO',
  MARINA = 'MARINA'
}

export interface APIResponse<T> {
  data: T;
  success: boolean;
  error?: string;
  timestamp: Date;
}

export interface FilterOptions {
  theaters?: TheaterChain[];
  genres?: string[];
  dateRange?: {
    start: Date;
    end: Date;
  };
  timeRange?: {
    start: string; // HH:MM format
    end: string;
  };
}

export const theaterLabels: Record<TheaterChain, string> = {
  [TheaterChain.ROXIE]: 'Roxie',
  [TheaterChain.BALBOA]: 'Balboa',
  [TheaterChain.VOGUE]: 'Vogue',
  [TheaterChain.FOURSTAR]: '4-Star',
  [TheaterChain.NEW_PEOPLE]: 'New People Cinema',
  [TheaterChain.LANDMARK]: 'Landmark Opera Plaza',
  [TheaterChain.PRESIDIO]: 'Presidio',
  [TheaterChain.MARINA]: 'Marina',
};
