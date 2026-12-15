# SF Indie Movie Calendar

A movie schedule aggregation app for San Francisco independent theaters.

## Features

- Monthly calendar view with movie showtimes
- Aggregates data from 5 SF indie theaters:
  - Roxie Theater
  - Balboa Theater 
  - Vogue Theater
  - 4-Star Theater
  - [New People Cinema](https://roxie.com/series/new-people-cinema/) in Japantown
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
New People Cinema at 1746 Post Street. The other venues publish monthly
Squarespace calendars. Successful fetches are cached for 30 minutes.
The grid and film cards use San Francisco time.

Run `npm test` for offline parser, venue, and date regression tests.

## Deployment

Deploy easily on [Vercel](https://vercel.com/new) or any platform that supports Next.js.