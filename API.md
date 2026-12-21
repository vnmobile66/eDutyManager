# Duty Roster API

Tài liệu này mô tả implementation hiện tại cho Zalo Mini App. Backend dùng Node.js, Express, MongoDB Atlas và Mongoose. Mọi response JSON có `requestId`; dùng giá trị này khi báo lỗi.

## General

- Local base URL: `http://localhost:<PORT>` (mặc định `5000`)
- Production base URL: `https://<YOUR_VERCEL_DOMAIN>`
- Prefix/version: `/api/v1`
- Content type cho request body: `application/json`
- Timezone nghiệp vụ: `Asia/Ho_Chi_Minh`; ngày là `YYYY-MM-DD`
- Một tuần: Thứ Hai đến Chủ nhật. Chủ nhật là ngày nghỉ cố định; không tạo Schedule cho Chủ nhật.
- Một ngày Thứ Hai–Thứ Bảy có tối đa một Schedule. Không có shift, primary/backup user, hay vai trò ưu tiên trong `assignedUsers`.

Response thành công:

```json
{ "success": true, "data": {}, "requestId": "<UUID>" }
```

Response lỗi:

```json
{ "success": false, "error": { "code": "<CODE>", "message": "<MESSAGE>" }, "requestId": "<UUID>" }
```

## Authentication

### Zalo login

`POST /api/v1/auth/zalo` — public, rate-limited theo IP.

```json
{ "accessToken": "<ZALO_ACCESS_TOKEN>" }
```

Backend gửi access token đến Zalo identity provider, sau đó tìm User theo `zaloUserId`. Chỉ User đã có trong whitelist và `isActive: true` nhận được JWT của backend. Frontend không gửi `zaloUserId` để xác thực ở môi trường thông thường.

```json
{
  "success": true,
  "data": {
    "token": "<BACKEND_JWT>",
    "user": {
      "id": "<USER_ID>",
      "displayName": "Nguyen Van A",
      "avatarUrl": "https://...",
      "role": "viewer"
    }
  },
  "requestId": "<UUID>"
}
```

JWT expiration is configured by `JWT_EXPIRES_IN` (default `7d`). There is no `GET /api/v1/auth/me` endpoint in the current source; retain the returned `user` with the JWT and refresh it by logging in again.

For every protected endpoint, send the backend JWT—not the Zalo access token:

```http
Authorization: Bearer <BACKEND_JWT>
Content-Type: application/json
```

The local-only development bypass is intentionally not an integration API and must not be placed in frontend production code.

## Permissions

| Area | Public | Admin | Viewer |
| --- | --- | --- | --- |
| `POST /auth/zalo` | Yes | Yes | Yes |
| Health endpoints | Yes | Yes | Yes |
| Read schedules | No | Yes | Yes |
| Create/update/delete schedules | No | Yes | No |
| Admin user management | No | Yes | No |

Authentication also rejects an inactive user or a token whose `authVersion` is stale.

## Schedule model and display rules

Persisted Schedule fields are `dutyDate` (string), `requiredStaffCount` (positive integer), `assignedUsers` (User ObjectId array), optional `note`, `createdBy`, `updatedBy`, `createdAt`, and `updatedAt`. `dutyDate` is unique; `assignedUsers` is indexed.

Only existing active User records can be assigned. The same User cannot appear twice in a day, but may be assigned on multiple dates. `requiredStaffCount` is at most `MAX_STAFF_PER_DAY` (default `100`), and assigned count cannot exceed it. Assignment may be empty or partial.

`assignedUsers` are populated only with public fields (`_id`, `displayName`, `avatarUrl`). They are peers; array order has no business meaning.

| Status | Rule |
| --- | --- |
| `dayOff` | Sunday |
| `notCreated` | Working day without a Schedule document |
| `unassigned` | Schedule has no assigned users |
| `partiallyAssigned` | `0 < assignedCount < requiredStaffCount` |
| `fullyAssigned` | `assignedCount === requiredStaffCount` |

`assignedCount` is the number of assigned users and `remainingCount` is `requiredStaffCount - assignedCount`. Status is computed by backend and never accepted from the client. `dayOfWeek` is JavaScript numbering: `0` Sunday through `6` Saturday.

### Get a week

`GET /api/v1/schedules?week=2026-12-21` — authenticated Admin or Viewer.

`week` is optional, must be a real `YYYY-MM-DD` date, and may be any day in the requested week. Omitting it selects the current Vietnam week.

```json
{
  "success": true,
  "data": {
    "weekStart": "2026-12-21",
    "weekEnd": "2026-12-27",
    "timezone": "Asia/Ho_Chi_Minh",
    "days": [
      {
        "id": "<SCHEDULE_ID>",
        "dutyDate": "2026-12-21",
        "date": "2026-12-21",
        "dayOfWeek": 1,
        "requiredStaffCount": 3,
        "assignedUsers": [{ "_id": "<USER_ID>", "displayName": "Nhan vien A", "avatarUrl": "https://..." }],
        "assignedCount": 1,
        "remainingCount": 2,
        "note": "Ghi chu",
        "status": "partiallyAssigned",
        "isMine": true
      },
      {
        "date": "2026-12-27",
        "dayOfWeek": 0,
        "requiredStaffCount": 0,
        "assignedUsers": [],
        "assignedCount": 0,
        "remainingCount": 0,
        "note": "",
        "status": "dayOff",
        "isMine": false
      }
    ]
  },
  "requestId": "<UUID>"
}
```

`days` always has seven entries in Monday-to-Sunday order. A `notCreated` working day has `requiredStaffCount: null`, `remainingCount: null`, empty users and `note: ""`.

### Get one date

`GET /api/v1/schedules/:date` — authenticated Admin or Viewer. `date` must be a real `YYYY-MM-DD` value. It returns the same day object as above. A Sunday returns `dayOff`; an uncreated working day returns `notCreated` rather than 404.

### Get my assignments

`GET /api/v1/schedules/my` — authenticated Admin or Viewer.

Optional filtering is one of:

- `?week=2026-12-21`
- `?from=2026-12-21&to=2026-12-26`

`week` cannot be combined with `from` or `to`. `from` and `to` must both be real dates and `from <= to`. With no query, it returns the current Vietnam week. The response is `{ from, to, timezone, days }`; `days` contains only Schedule documents in which the JWT user is assigned, ordered by date. The client cannot select another user by supplying a user ID.

### Create a schedule

`POST /api/v1/schedules` — Admin only.

```json
{
  "dutyDate": "2026-12-21",
  "requiredStaffCount": 3,
  "assignedUsers": ["<USER_ID_A>", "<USER_ID_B>"],
  "note": "Lich truc thu Hai"
}
```

Allowed body keys are exactly `dutyDate`, `requiredStaffCount`, `assignedUsers`, `note`; at least one key is required by the route validator, while service validation requires a valid date and count. `assignedUsers` may be `[]` or omitted (creates no assignments). `createdBy` and `updatedBy` come from the JWT. Success is `201` and returns a computed schedule object (the same schedule fields shown in the weekly response, without `date` or `dayOfWeek`).

`note`, when present, must be a string of at most 2000 characters.

### Update a schedule

`PATCH /api/v1/schedules/:id` — Admin only. Send one or more allowed fields:

```json
{ "requiredStaffCount": 2, "assignedUsers": ["<USER_ID_A>", "<USER_ID_B>"] }
```

The backend merges the submitted values with existing data and validates the final state. It rejects moving to Sunday, moving onto an occupied date, duplicate/invalid/inactive assignees, assignments over capacity, or a capacity lower than the final assigned count. To lower capacity while removing people, send both fields in this same request. It does not remove or move users automatically. Success is `200` with the computed schedule object.

### Delete a schedule

`DELETE /api/v1/schedules/:id` — Admin only. This is a hard delete of the Schedule document only; it never deletes Users.

```json
{ "success": true, "data": { "id": "<SCHEDULE_ID>" }, "requestId": "<UUID>" }
```

## Admin user management

All endpoints below require an Admin JWT.

### List users

`GET /api/v1/admin/users`

Returns an array of User documents selected as: `_id`, `zaloUserId`, `displayName`, `avatarUrl`, `role`, `isActive`, `lastLoginAt`, `createdAt`, `updatedAt`.

### Add a whitelist user

`POST /api/v1/admin/users`

```json
{
  "zaloUserId": "<ZALO_USER_ID>",
  "displayName": "Nhan vien A",
  "avatarUrl": "https://...",
  "role": "viewer",
  "isActive": true
}
```

`zaloUserId` and `displayName` are required; `role`, if provided, is `admin` or `viewer`. A duplicate Zalo ID returns `409 DUPLICATE_RESOURCE`.

### Update a user

`PATCH /api/v1/admin/users/:id`

Allowed keys: `displayName`, `avatarUrl`, `role`, `isActive`. Changing role or active state increments `authVersion`, invalidating prior JWTs. The final active admin cannot be demoted or disabled (`409 LAST_ADMIN_PROTECTED`).

### Disable a user

`DELETE /api/v1/admin/users/:id`

This is soft disable (`isActive: false`), not a hard delete. It also protects the final active Admin.

## Health

- `GET /api/v1/health/live`: public liveness response `{ "status": "live" }`; no database required.
- `GET /api/v1/health/ready`: public; connects/checks MongoDB and returns `{ "status": "ready" }`, or `503 SERVICE_UNAVAILABLE` if unavailable.

## Errors and frontend handling

| HTTP | Codes currently emitted | Frontend action |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Show `error.message`; correct input. |
| 413 | `PAYLOAD_TOO_LARGE` | Reduce the JSON request body (maximum is 10kb). |
| 401 | `AUTH_REQUIRED`, `AUTH_INVALID`, `ZALO_TOKEN_INVALID`, `DEV_AUTH_INVALID`, `DEV_AUTH_DISABLED` | Login again; do not retry with a Zalo token in protected calls. |
| 403 | `FORBIDDEN`, `WHITELIST_DENIED`, `ACCOUNT_DISABLED`, `ASSIGNEE_NOT_ELIGIBLE` | Show access/eligibility message. |
| 404 | `RESOURCE_NOT_FOUND` | Refresh or show not found. |
| 409 | `DUPLICATE_RESOURCE`, `SCHEDULE_DATE_CONFLICT`, `LAST_ADMIN_PROTECTED` | Reload relevant data and resolve conflict. |
| 429 | `RATE_LIMITED` | Slow login retries. |
| 500 | `INTERNAL_SERVER_ERROR` | Offer retry; do not log out automatically. |
| 503 | `SERVICE_UNAVAILABLE`, `ZALO_SERVICE_UNAVAILABLE` | Offer retry. |

Mongo/Mongoose validation and invalid ObjectId casts normalize to `400 VALIDATION_ERROR`. Error responses do not expose stack traces, secrets, access tokens or MongoDB connection values.

## Frontend integration guide

1. Use the official Zalo Mini App SDK to obtain an access token; SDK method names are intentionally not prescribed by this backend.
2. Send it to `POST /auth/zalo`, then store the returned backend JWT using an appropriate Mini App storage mechanism.
3. Attach the Bearer JWT to schedule and admin calls. On 401, discard/re-authenticate; do not send credentials or secrets to the UI.
4. Load `GET /schedules` for the current week. For navigation, send any date in prior/next week as `week`.
5. Render exactly seven weekly days. Sunday is `dayOff`; do not offer schedule creation there. Render `assignedCount/requiredStaffCount` and `remainingCount`; `notCreated` has null count fields.
6. Use `isMine` only as computed by the server. Never infer a primary person from position zero of `assignedUsers`.
7. For Admin, render assignment as a multi-select and submit the whole final `assignedUsers` list. To reduce capacity with removals, submit capacity and list together.
8. For Viewer, hide write controls; backend still enforces this rule.

## Environment and deployment

Backend configuration includes `MONGODB_URI`, `JWT_SECRET`, JWT issuer/audience/expiration settings, `DUTY_TIMEZONE`, `MAX_STAFF_PER_DAY`, CORS settings, and Zalo identity URL/timeout settings. Never put their secret values, `DEV_AUTH_BYPASS_KEY`, or MongoDB URI in a frontend build. Set the production base URL to the deployed Vercel domain.

## Endpoint summary

| Method | Endpoint | Authentication | Role | Description |
| --- | --- | --- | --- | --- |
| POST | `/api/v1/auth/zalo` | No | Public | Zalo login and backend JWT issuance |
| GET | `/api/v1/health/live` | No | Public | Liveness |
| GET | `/api/v1/health/ready` | No | Public | Database readiness |
| GET | `/api/v1/schedules` | Yes | Admin/Viewer | Weekly schedule |
| GET | `/api/v1/schedules/my` | Yes | Admin/Viewer | Current user's assignments |
| GET | `/api/v1/schedules/:date` | Yes | Admin/Viewer | Daily schedule state |
| POST | `/api/v1/schedules` | Yes | Admin | Create schedule |
| PATCH | `/api/v1/schedules/:id` | Yes | Admin | Update schedule |
| DELETE | `/api/v1/schedules/:id` | Yes | Admin | Delete schedule |
| GET | `/api/v1/admin/users` | Yes | Admin | List whitelist users |
| POST | `/api/v1/admin/users` | Yes | Admin | Add whitelist user |
| PATCH | `/api/v1/admin/users/:id` | Yes | Admin | Update user |
| DELETE | `/api/v1/admin/users/:id` | Yes | Admin | Soft-disable user |
