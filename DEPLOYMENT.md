# Deploying Duty Roster API to Vercel and MongoDB Atlas

This guide deploys the existing Express application; it does not provision an Admin automatically.

## 1. Create Atlas resources

1. Create an Atlas cluster suitable for the expected small workload.
2. Create a dedicated database user with access only to the application database (for example `duty_roster`), not broad cluster administration rights.
3. Configure Network Access. Prefer the narrowest supported Atlas/Vercel connectivity option for your plan. Vercel's serverless outbound addresses can vary; if a temporary broad rule is required, treat it as a risk, restrict database-user privileges, set a review date, and replace it when a narrower supported option is available.
4. Copy the driver connection string and substitute the database-user credentials locally in Vercel environment settings only. Do not paste it into source, tickets, screenshots or frontend code.

## 2. Prepare the repository

1. Commit source without `.env`, `node_modules`, `.vercel`, generated coverage or secrets.
2. Push to GitHub.
3. This project needs no `vercel.json`: Vercel can use the `app.js` entrypoint, which exports the Express application and never calls `listen`.

## 3. Import and configure Vercel

1. Import the GitHub repository in Vercel. Mongoose 9 requires Node.js 20.19 or newer; use a supported Vercel runtime (22.x, 24.x or 26.x) and keep the `engines.node` value in `package.json` aligned.
2. Add environment variables separately for Production, Preview and Development as appropriate:

| Variable | Required | Environments | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | Production=`production`; local development=`development` | Do not enable the bypass outside development. |
| `PORT` | No | Local only | Defaults to `5000`; Vercel assigns its own port. |
| `MONGODB_URI` | Yes | Each deployed environment | Use a database-specific Atlas URI. |
| `JWT_SECRET` | Yes | Each environment | Unique random secret, at least 32 characters. |
| `JWT_EXPIRES_IN` | No | All | Defaults to `7d`. |
| `JWT_ISSUER`, `JWT_AUDIENCE` | No | All | Keep clients and API configuration aligned. |
| `DUTY_TIMEZONE` | No | All | Defaults to `Asia/Ho_Chi_Minh`. |
| `MAX_STAFF_PER_DAY` | No | All | Positive integer; defaults to `100`. |
| `CORS_ORIGINS` | Yes in production | Production/Preview | Comma-separated exact permitted origins; never wildcard in production. |
| `ZALO_USER_INFO_URL`, `ZALO_IDENTITY_TIMEOUT_MS` | No | All | Defaults target the Zalo identity endpoint and 5000ms. |
| `AUTH_LOGIN_RATE_WINDOW_MS`, `AUTH_LOGIN_RATE_MAX` | No | All | Login rate-limit settings. |

`DEV_AUTH_BYPASS` and `DEV_AUTH_BYPASS_KEY` are local-only. They must not be added to Production or Preview. The app rejects the bypass on Vercel. Bootstrap and local test-user variables are local utilities and must not be configured on Vercel.

## 4. Deploy and validate

1. Deploy from Vercel.
2. Verify without authentication:

```sh
curl https://<YOUR_VERCEL_DOMAIN>/api/v1/health/live
curl https://<YOUR_VERCEL_DOMAIN>/api/v1/health/ready
```

`live` verifies the function process. `ready` tests MongoDB connectivity and returns `503` when Atlas is inaccessible.

3. Test Zalo authentication only with a permitted, active whitelist account. Confirm that an account outside the whitelist receives no backend JWT.
4. Set `CORS_ORIGINS` to the actual Zalo Mini App/frontend origins, redeploy after changing it, and verify browser preflight/requests.
5. Replace `https://<YOUR_VERCEL_DOMAIN>` in the operational copy of `API.md` or frontend configuration with the real domain.

## Local development and test safety

Copy `.env.example` to `.env`, provide local secrets, then run `npm install` and `npm run dev`. `vercel dev` may be used when simulating Vercel locally.

For database integration tests, set `MONGODB_URI_TEST` to a dedicated database whose name includes `test`; never use `MONGODB_URI`. Production data must never be seeded or cleared by tests. The existing seed scripts are manual local utilities, not deployment hooks.
