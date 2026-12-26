# Swiss Travel Calculator

A premium web experience for planning Swiss itineraries and comparing public transport costs.

## Stack

- Next.js 15 (App Router)
- React 19
- TypeScript
- CSS design system
- Lucide icons

## Getting started

Requirements: Node.js 20.9 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Environment variables

Create a local `.env.local` file for server-only credentials. Never commit API keys.

```env
OJP_V2_API_KEY=
OJP_FARE_API_KEY=
OJP_V1_API_KEY=
DATABASE_URL=
```

## Current status

- [x] Initial responsive landing page and trip-planner interaction
- [ ] Connect Open Transport Data Journey Planner (OJP)
- [ ] Integrate OJP Fare quotes (integration / non-binding environment)
- [ ] Normalize fare products and compare ticket/pass scenarios
- [ ] Add persistence, validation, rate limiting and monitoring
- [ ] Deploy production website

**Important:** The current planner is a UI prototype. It does not yet request live schedules or calculate real fares. Fare API responses must be treated according to the provider's current service status and terms; they are not guaranteed final ticket prices.
