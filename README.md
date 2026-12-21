# Duty Roster API

Node.js 20.19+ / Express / Mongoose backend, designed for Vercel Serverless.

See [API.md](API.md) for the implemented API contract and Zalo Mini App integration guide.

## Setup

1. Copy `.env.example` to `.env` and provide `MONGODB_URI` and `JWT_SECRET`.
2. Run `npm install`.
3. Run `npm run dev` for local development.

Run `npm test` for the Node.js test suite. The suite uses mocks and does not
connect to an Atlas production database.

Endpoints:

- `GET /api/v1/health/live` checks process liveness without MongoDB.
- `GET /api/v1/health/ready` verifies MongoDB connectivity.

`app.js` exports the Express application for Vercel. `server.js` is only for local listening.

## Local whitelist test accounts

Never run this on Vercel. In local `.env`, set `NODE_ENV=development`, a MongoDB URI and JWT settings, then provide two different Zalo IDs:

```env
TEST_ADMIN_ZALO_ID=local-admin-zalo-id
TEST_VIEWER_ZALO_ID=local-viewer-zalo-id
TEST_ADMIN_DISPLAY_NAME=Local Test Admin
TEST_VIEWER_DISPLAY_NAME=Local Test Viewer
```

Run `npm run seed:test-users`. The script only creates missing IDs; it never updates or replaces an existing user. To log in through the local-only development bypass, also set `DEV_AUTH_BYPASS=true` and a temporary `DEV_AUTH_BYPASS_KEY` with at least 32 characters. See `SECURITY.md`.
