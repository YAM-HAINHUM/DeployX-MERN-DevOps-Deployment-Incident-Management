# DeployX REST API reference

This reference reflects the route mounts in `server/src/app.js` and the client wrappers in `client/src/api/index.js`. A source comparison against the previous documentation snapshot found no backend, route, controller, model, or API-client changes; the application-code update in the latest branch is stylesheet-only. Base path: `/api`. Unless stated otherwise, protected routes require `Authorization: Bearer <JWT>`. JSON endpoints accept and return `application/json`.

## Common responses and access rules

- `400 Bad Request`: express-validator or Mongoose validation failure, malformed resource ID, or invalid JSON.
- `401 Unauthorized`: absent, invalid, or expired token, or unavailable user.
- `403 Forbidden`: authenticated role is not permitted.
- `404 Not Found`: route or accessible resource not found.
- `409 Conflict`: duplicate unique value such as an email.
- `500 Internal Server Error`: sanitized generic server error.
- Developer access is restricted by owned/member project relationships and selected direct ownership/reporting/assignment relations. Admin has platform-wide access where the controller applies the Admin path. Authorization varies by resource and operation; see endpoint notes.

Examples use illustrative IDs and values, not live records or credentials.

## Health

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | No | API process health response |

Response `200`:

```json
{ "status": "ok", "timestamp": "2026-01-01T12:00:00.000Z" }
```

## Authentication

| Method | Path | Auth | Purpose / data |
|---|---|---|---|
| POST | `/auth/register` | No | Create Developer account. Required body: `name`, valid `email`, `password` (minimum six characters). A submitted role is not used to grant Admin. |
| POST | `/auth/login` | No | Authenticate by `email` and `password`; returns signed JWT and safe user document. |
| GET | `/auth/demo-config` | No | Returns whether Developer/Admin demo accounts are configured and their email addresses only. |
| GET | `/auth/me` | Yes | Current safe user document. |
| PUT | `/auth/profile` | Yes | Updates supported `name` and/or `avatar` fields. |

Registration/login success shape:

```json
{
  "token": "<signed-jwt>",
  "user": { "_id": "<user-id>", "name": "Example Developer", "email": "dev@example.test", "role": "developer" }
}
```

Invalid registration/login input returns `400`; invalid credentials return `401`; duplicate email returns `409`. Password fields use `select: false`, are hashed with bcrypt cost 12, and are omitted from user JSON.

## Projects

All project routes require authentication.

| Method | Path | Query/body | Access |
|---|---|---|---|
| GET | `/projects` | No query parameters | Admin sees all; Developer sees owned/member projects. |
| POST | `/projects` | JSON project fields; `name` required. Optional: `description`, `repository`, `techStack`, `status`, `members`. | Creator becomes owner. |
| GET | `/projects/:id` | Path ID | Admin or project owner/member. |
| PUT | `/projects/:id` | Supported project fields | Admin or owner; model validators run. |
| DELETE | `/projects/:id` | Path ID | Admin or owner. |

List/detail response: `{ "projects": [ ... ] }` or `{ "project": { ... } }`. Create returns `201` and `{ "project": ... }`. Delete returns `{ "message": "Project deleted successfully" }`.

`status` is `active`, `inactive`, or `archived`, default `active`. `owner` is set from the authenticated user; it is not an input ownership grant.

## Services and on-demand health checks

All service routes require authentication.

| Method | Path | Query/body | Access |
|---|---|---|---|
| GET | `/services` | Optional `project` query filter | Admin sees all; Developer service access is derived from project access or direct owner. |
| POST | `/services` | `name`, accessible `project` required. Optional `description`, `type`, `environments`. | Project access checked before create; owner set to caller. |
| GET | `/services/:id` | Path ID | Accessible service only. |
| PUT | `/services/:id` | Editable name/description/type/environments; optional accessible project | Accessible service only. |
| DELETE | `/services/:id` | Path ID | Accessible service only. |
| POST | `/services/:id/health-check` | No body | Performs an on-demand HTTP GET for each configured environment URL. |

Environment values: `name` (`development`, `staging`, `production`), required `url`, optional `healthCheckUrl`, `status` (`healthy`, `unhealthy`, `unknown`), `lastChecked`, and `responseTime`. The check uses `healthCheckUrl` when set, otherwise `url`. Timeout is configured by `HEALTH_CHECK_TIMEOUT` (default 5000 ms). Redirects are capped at three. HTTP status below 400 is marked healthy; 400+ or request failure is unhealthy. Status, check time, and elapsed time are saved on the Service document.

Check response: `{ "service": { ...updated service... } }`; inaccessible service returns `404`. The source uses Axios URL requests but does not show an explicit private-network/IP-range denylist, consecutive-failure counter, check-history collection, or scheduled health checker.

## Deployments

All deployment routes require authentication.

| Method | Path | Query/body | Access |
|---|---|---|---|
| GET | `/deployments` | Optional `project`, `environment`, `status`, `limit` (default 50) | Admin sees platform records; Developer sees related accessible project/deployer records. |
| POST | `/deployments` | `version`, valid `environment`, accessible `project` required. Optional `service`, `status`, `notes`, `commitHash`, duration/timestamp model fields. | Optional service must belong to the selected project and be accessible. |
| GET | `/deployments/:id` | Path ID | Accessible deployment only. |
| PUT | `/deployments/:id` | Editable version/environment/status/project/service/commitHash/notes | Accessible deployment; new project/service references are checked. |
| DELETE | `/deployments/:id` | Path ID | Accessible deployment only. |

Environment: `development`, `staging`, `production`. Status: `pending`, `running`, `success`, `failed`, `rolled_back`; model default `pending`. Create returns `201` `{ "deployment": ... }`; list returns `{ "deployments": [...] }`; delete returns a success message. Deployment create records the actor and writes a `DEPLOY` activity log. This is a deployment record workflow, not an integrated CI/CD runner.

## Incidents

All incident routes require authentication.

| Method | Path | Query/body | Access |
|---|---|---|---|
| GET | `/incidents` | Optional `project`, `status`, `severity` | Admin sees platform incidents; Developer access follows reporting/assignment or accessible project relationships. |
| POST | `/incidents` | Required `title`, `description`, `severity`, accessible `project`; optional `service`, `assignedTo`, `status` | Reporter set to caller; service must belong to project and be accessible. |
| GET | `/incidents/:id` | Path ID | Accessible incident only. |
| PUT | `/incidents/:id` | Supported `title`, `description`, `severity`, `status`, `assignedTo`, `project`, `service`, optional `note` | Accessible incident; project/service references checked when changed. |
| DELETE | `/incidents/:id` | Path ID | Accessible incident only. |
| POST | `/incidents/:id/timeline` | `action` (optional, defaults to `NOTE`), `note` | Accessible incident; adds a timeline event by current user. |

Severity is `critical`, `high`, `medium`, or `low`; status is `open`, `investigating`, `resolved`, or `closed`. Changing status appends a timeline entry; changing to `resolved` sets `resolvedAt`. There is no separate incident assignment endpoint or automatic critical-incident alert module in the current API.

## Dashboard and activity

| Method | Path | Auth | Query | Purpose |
|---|---|---|---|---|
| GET | `/dashboard/stats` | Yes | None | MongoDB-derived totals, seven-day deployment trend, incident severity counts, recent activity; Admin response additionally contains platform user stats. |
| GET | `/dashboard/activity` | Yes | Optional `resource`, `limit` (default 100) | Returns latest activity records; Admin sees all; Developer sees own logs. |

Dashboard response shape:

```json
{
  "stats": {
    "totalProjects": 0, "totalDeployments": 0, "successfulDeployments": 0,
    "failedDeployments": 0, "successRate": 0, "openIncidents": 0,
    "totalIncidents": 0, "healthyServices": 0, "unhealthyServices": 0,
    "totalServiceEnvironments": 0
  },
  "deploymentTrend": [{ "day": "Mon", "success": 0, "failed": 0, "total": 0 }],
  "incidentsBySeverity": [{ "severity": "critical", "count": 0 }],
  "recentActivity": []
}
```

Admin additionally receives `userStats` with total, admins, developers, and activity-derived active-in-last-seven-days counts. `successRate` is successful deployments divided by all deployments. Service totals derive from environment statuses on Service records; historical uptime or availability percentages are not calculated. There are no date/project/environment analytics filters on this endpoint.

Activity list response: `{ "logs": [...] }`. Supported resource filter values are not enforced as a fixed enum by the controller.

## Admin directory

| Method | Path | Auth | Authorization | Purpose |
|---|---|---|---|---|
| GET | `/admin/users` | Yes | Admin only | Up to 100 newest users plus total/admin/active-in-7-days summary and activity counts/timestamps. |

Response: `{ "summary": { "totalUsers": 0, "adminUsers": 0, "activeUsers": 0 }, "users": [...] }`. Password is not selected. No user create/update/delete or role-management API is mounted.

## Routes not implemented

The current server has no `/api/analytics`, `/api/notifications`, `/api/alerts`, `/api/reports`, alarm-event, export, or report-PDF/CSV/Excel routes. It has no Socket.IO endpoint, push notification delivery, or background scheduler. The web client contains no corresponding analytics, notification, alert/alarm, or report pages in this checkout. Do not call these planned or absent functions available APIs.
