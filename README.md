# Swiss Travel Calculator

A premium web experience for planning Swiss itineraries and comparing public transport costs.

## Stack

- Next.js 15 (App Router)
- React 19
- TypeScript
- OpenTransportData Switzerland OJP 2.0
- XML parsing with fast-xml-parser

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

## Current implementation

- [x] Responsive landing page and multi-segment trip planner
- [x] Server-side OJP 2.0 stop lookup and trip search endpoint (`POST /api/route`)
- [x] OJP 2.0 timetable options displayed in the trip planner
- [x] OJP Fare quote request integration (beta / integration environment; requires runtime validation)
- [ ] Fare product normalization and ticket/pass scenario comparison
- [ ] Passenger, class and entitlement-aware pricing
- [ ] Persistence, validation, rate limiting and monitoring
- [ ] Production acceptance tests and deployment verification

## Important limitations

The current route search uses OJP 2.0 to resolve station names and request public-transport connections. The route endpoint now submits each returned OJP 2.0 Trip to OJP Fare for standard and HTA (Half Fare Travelcard) indicative quotes. The selected travel class is passed to the fare request. Adult totals in the UI are currently estimated by multiplying the single-adult quote; validate this assumption before production use.

OJP Fare is a separate service that needs a complete OJP Trip in its request. Its current service status and price quotes must be treated as beta / non-binding; final prices and conditions must be confirmed with the transport provider.

The API route keeps tokens server-side. Do not expose API keys in browser code or commit them to Git.
