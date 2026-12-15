# SF Indie Movie Calendar

A movie schedule aggregation app for San Francisco independent theaters.

## Features

- Monthly calendar view with movie showtimes
- Aggregates data from 8 SF theaters:
  - Roxie Theater
  - Balboa Theater 
  - Vogue Theater
  - 4-Star Theater
  - [New People Cinema](https://roxie.com/series/new-people-cinema/) in Japantown
  - Landmark Opera Plaza Cinema
  - Presidio Theatre
  - Marina Theatre
- Minimal black and white design
- Mobile responsive
- Theater filtering

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

## Showtimes

Roxie publishes a shared calendar. Screenings labeled "New People:" belong to
New People Cinema at 1746 Post Street. Balboa, Vogue, and 4-Star publish monthly
Squarespace calendars. Opera Plaza uses Landmark's schedule and film listings.
Presidio and Marina share the Lee Neighborhood Theatres schedule, supplemented
by the special screenings on each venue's page. Successful fetches are cached for 30 minutes.
The grid and film cards use San Francisco time.

Run `npm test` for offline parser, venue, and date regression tests.

## Deployment

Deploy easily on [Vercel](https://vercel.com/new) or any platform that supports Next.js.