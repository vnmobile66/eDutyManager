# Security policy and operational controls

## Security controls in this repository

- Zalo access tokens are verified server-side with the configured Zalo identity endpoint. Client-supplied Zalo IDs are not trusted in normal operation.
- Backend JWTs use HS256 and are verified with an algorithm allow-list, issuer, audience and expiration. The authenticated User is reloaded from MongoDB for every protected request; disabled accounts and stale `authVersion` tokens are denied.
- RBAC uses the database User role. Schedule writes and all `/admin` routes require `admin`; Viewer cannot select another user's personal schedule.
- Schedule input restricts writable fields, validates real calendar dates, forbids Sunday, validates ObjectIds, duplicates, capacity, active whitelist membership and note length/type.
- Express enables Helmet, disables `x-powered-by`, limits JSON bodies to 10kb, assigns request IDs, uses configured CORS, and rate-limits login attempts.
- Error responses are sanitized. They do not return stack traces, tokens, secret values or MongoDB URIs.
- Mongoose connection state and in-flight promises are cached in `globalThis`; no connection is opened merely by importing `app.js`.

## Required operational practices

1. Keep `.env` out of Git. Use Vercel environment variables for deployed environments.
2. Set a unique, high-entropy `JWT_SECRET` (at least 32 characters) per environment. Never use a placeholder from `.env.example`.
3. Keep `DEV_AUTH_BYPASS=false` in production and Vercel. The application rejects it outside local development.
4. Set exact HTTPS origins in `CORS_ORIGINS`; do not use `*` in production.
5. Use a least-privilege MongoDB database user and rotate credentials immediately if exposed.
6. Use a separate `MONGODB_URI_TEST` database for destructive integration tests. Never point it at an application database.
7. Limit Atlas network access to the narrowest practical set. Vercel egress addresses may require an approved provider-specific approach; document and periodically review any broader access rule.

## Incident note

A MongoDB connection string was previously present in `tests/health.test.js` and has been removed. If that string was ever committed, pushed, copied, or used outside a controlled local machine, rotate the corresponding Atlas database-user password immediately and review Atlas access/audit logs. Removing it from the working tree does not remove it from Git history or third-party copies.

## Reporting

Do not report vulnerabilities through public issues. Share reproduction details, affected version/commit and impact with the repository owner through an approved private channel. Never include passwords, JWTs, Zalo access tokens, bypass keys or MongoDB URIs in the report.
