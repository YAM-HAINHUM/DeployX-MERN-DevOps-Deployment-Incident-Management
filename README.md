# DeployX — DevOps Deployment & Incident Management Platform

DeployX is a MERN-stack operations workspace for managing projects, registered services, deployment records, service health checks, incidents, and audit activity. It provides distinct Admin and Developer experiences backed by MongoDB and an Express REST API.

> **Source-verified scope:** This checkout implements the core operations platform described above. Advanced analytics endpoints, a persisted notification center, alert rules and alarms, scheduled monitoring, Socket.IO delivery, and product-generated reports/exports are not present in the current source. Do not interpret dashboard charts or the academic project report as those product features.

## Features

- **Authentication and roles:** Developer registration, login, signed JWTs, password hashing, protected APIs, and server-side Admin authorization.
- **Admin workspace:** Platform-wide dashboard, user directory, and access to projects, services, deployments, monitoring, incidents, activity, and settings.
- **Developer workspace:** Project-scoped dashboard and tools for projects, services, deployments, monitoring, incidents, activity, and profile/theme settings.
- **Projects:** Create, list, view, update, and delete project records, including repository, technology stack, status, owner, and members.
- **Services and monitoring:** Register services with environment URLs, invoke an HTTP health check, and persist the environment status, check time, and response time.
- **Deployments:** Create and manage release records with version, project, optional service, environment, status, commit hash, notes, and timestamps.
- **Incidents:** Record incidents with severity/status, project/service assignment, reporter/assignee references, resolution timestamp, and a timeline.
- **Dashboard and audit activity:** MongoDB-derived role-aware counts, seven-day deployment and incident summaries, recent activity, and activity log filtering.
- **Theme and profile settings:** Dark/light/system appearance preference and profile display-name editing.
- **Responsive visual rules:** Shared CSS tokens and app-frame refinements for typography, cards, tables, forms, light-theme color overrides, and narrow-screen layout. These source rules have not been browser-verified in this documentation update.

## Technology

| Layer | Technologies |
|---|---|
| Client | React 19, Vite, Tailwind CSS 4, React Router 7, Axios, Framer Motion, Recharts, Lucide React |
| Server | Node.js, Express 4, Mongoose, MongoDB, express-validator |
| Identity | bcryptjs password hashes, JSON Web Tokens |
| Validation | express-validator request checks and Mongoose schema validation |

## Architecture

```mermaid
flowchart LR
  Browser["React + Vite client"] -->|Axios /api, Bearer JWT| Express["Express REST API"]
  Express --> Auth["JWT authentication and role checks"]
  Express --> Controllers["Controllers and access-control helpers"]
  Controllers --> Models["Mongoose models"]
  Models --> MongoDB[("MongoDB")]
  Controllers --> Health["On-demand HTTP health checks"]
  Controllers --> Audit["Activity log writes"]
  Audit --> MongoDB
```

See [Architecture](documentation/ARCHITECTURE.md) for verified component, data, and workflow diagrams.

## Repository layout

```text
client/
  src/
    api/                 Axios API client and endpoint wrappers
    components/layout/   Admin and Developer application shells
    context/             Authentication, data revision, and theme state
    pages/               Auth, dashboards, projects, services, releases, incidents
server/
  src/
    config/              MongoDB connection
    controllers/         REST request handlers
    middleware/          Authentication, validation, error handling
    models/              User, Project, Service, Deployment, Incident, ActivityLog
    routes/              Express route definitions
    services/            On-demand health-check helper
    tests/               API integration test runner
documentation/
  API_Documentation.md
  ARCHITECTURE.md
  TESTING_REPORT.md
  DeployX_Project_Report.docx
  DeployX_Project_Report.pdf
```

## Requirements

- Node.js compatible with the installed Vite version (Node.js 20.19+ or 22.12+ recommended).
- npm.
- MongoDB reachable by the server.

## Setup

1. Copy `server/.env.example` to `server/.env` and set a private `JWT_SECRET` of at least 32 characters and the MongoDB URI. Optional demo account variables are available in the example file.
2. Install server dependencies and start the API:

   ```sh
   cd server
   npm install
   npm run dev
   ```

3. In a separate terminal, install client dependencies and start Vite:

   ```sh
   cd client
   npm install
   npm run dev
   ```

The client runs at `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:5000` by default. `API_PROXY_TARGET` can override the Vite proxy target. The API health endpoint is `GET /api/health`.

## Environment variables

The authoritative, non-secret template is [`server/.env.example`](server/.env.example).

| Variable | Purpose |
|---|---|
| `PORT` | Express listening port; defaults to 5000 |
| `MONGO_URI` | MongoDB connection string |
| `MONGO_SERVER_SELECTION_TIMEOUT` | MongoDB server-selection timeout in milliseconds |
| `MONGO_CONNECT_TIMEOUT` | MongoDB connection timeout in milliseconds |
| `JWT_SECRET` | Signing secret; server startup requires at least 32 characters |
| `JWT_EXPIRES_IN` | JWT duration; defaults to `7d` |
| `NODE_ENV` | Runtime environment |
| `HEALTH_CHECK_TIMEOUT` | On-demand health request timeout in milliseconds |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | Optional Developer demo account seed |
| `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD` | Optional Admin demo account seed |
| `CLIENT_URL` | Optional comma-separated CORS origin allowlist |
| `API_PROXY_TARGET` | Optional Vite development proxy destination |

Never commit `server/.env` or use real credentials in documentation.

## Documentation

- [Project report source and assessment PDF/DOCX](documentation/README.md)
- [REST API reference](documentation/API_Documentation.md)
- [System architecture and workflows](documentation/ARCHITECTURE.md)
- [Testing evidence and limitations](documentation/TESTING_REPORT.md)

## Testing

Frontend quality checks:

```sh
cd client
npm run lint
npm run build
```

Backend integration suite:

```sh
cd server
npm test
```

The backend test script connects to MongoDB and creates/deletes test records. Run it only against a disposable test database, never a production or personal database. Refer to [TESTING_REPORT.md](documentation/TESTING_REPORT.md) for actual execution status.

## Code0-assisted documentation

Code0 assisted with inspecting the current source for documented features and routes, preparing the assessment report and supporting documentation, and creating the DOCX/PDF generation and validation scripts. Claims were limited to the inspected implementation; the API integration suite and live UI flows were not executed as part of this documentation work. See the [Code0 experience chapter](documentation/source/DeployX_Project_Report.md#25-codezero-ai-assisted-development) for the evidence and scope.

## Screenshots and known limitations

No current running-app screenshots were available during preparation of this source-verified package. See the [screenshot evidence index](documentation/images/screenshots/README.md). The [report preview folder](documentation/images/report_previews/README.md) contains only renders of the academic assessment PDF for layout review, not product-generated reports. No product-level report-export workflow is implemented; no sample UI screenshots or test outcomes are fabricated.
