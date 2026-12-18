# DeployX architecture

## Scope and evidence

This description is based on the current client routes and API wrappers plus the Express mounts, route modules, controllers, Mongoose models, middleware, and server startup. It includes only components found in those files. Current source uses a browser React client, Express REST API, and MongoDB. It does not include Socket.IO, scheduled workers, a CI/CD executor, product report/export service, notification delivery service, or analytics service.

## MERN components

```mermaid
flowchart LR
  User["Admin or Developer"] --> Browser["React 19 + Vite"]
  Browser --> Router["React Router: role-specific route trees"]
  Router --> State["Auth, theme, data-revision contexts"]
  State --> Axios["Axios: /api + Bearer token"]
  Axios --> Express["Express 4 app"]
  Express --> Middleware["CORS, JSON, JWT, validation, error handler"]
  Middleware --> Routes["auth, projects, services, deployments, incidents, dashboard, admin"]
  Routes --> Controllers["Controllers + project access helpers"]
  Controllers --> Mongoose["Mongoose models"]
  Mongoose --> Mongo[("MongoDB")]
  Controllers --> Probe["On-demand Axios HTTP health requests"]
```

## Frontend and API communication

The Vite application entry is `client/src/main.jsx`; the active router in `client/src/App.jsx` separates `/admin/*` and `/dev/*`. `client/src/api/index.js` creates an Axios instance with `/api` base URL, attaches the local JWT in an Authorization header, and clears local auth state/redirects after an unauthorized response. Successful CRUD actions update page state and signal shared dashboard refreshes using the data revision context. No WebSocket or polling channel is present in the inspected client source.

### Shared visual styling

`client/src/index.css` contains global theme tokens and shared `.app-frame` overrides. Light/dark token values cover surfaces, text, borders, card shadows and chart tooltips. The latest source adds app-shell min-width/overflow constraints, fluid spacing and heading sizes, card/table/form control sizing, horizontal table overflow, utility-color normalization in light mode, and media rules at 1023/680/420 px. These are authored responsive rules, not browser test results; there is no screenshot evidence confirming every page at those widths.

```mermaid
sequenceDiagram
  participant U as User
  participant R as React route/page
  participant A as Axios client
  participant E as Express route
  participant C as Controller/access helper
  participant M as Mongoose
  participant DB as MongoDB
  U->>R: Submit action or load page
  R->>A: Request /api resource
  A->>A: Add Bearer token when available
  A->>E: HTTP + JSON
  E->>E: Authenticate / validate
  E->>C: Invoke matched handler
  C->>M: Query or mutate model
  M->>DB: Persist/read document
  DB-->>M: Result
  M-->>C: Document(s)
  C-->>E: JSON result/status
  E-->>A: HTTP response
  A-->>R: Resolve/reject request
  R-->>U: Render data or feedback
```

## MongoDB collections and relationships

Mongoose models create collections for `users`, `projects`, `services`, `deployments`, `incidents`, and `activitylogs` (Mongoose pluralization applies). All schemas use timestamps except embedded schemas, which are nested within parent documents.

```mermaid
erDiagram
  USER ||--o{ PROJECT : owns
  USER }o--o{ PROJECT : member
  PROJECT ||--o{ SERVICE : contains
  USER ||--o{ SERVICE : owns
  PROJECT ||--o{ DEPLOYMENT : records
  SERVICE o|--o{ DEPLOYMENT : target
  USER ||--o{ DEPLOYMENT : deployer
  PROJECT ||--o{ INCIDENT : tracks
  SERVICE o|--o{ INCIDENT : affects
  USER ||--o{ INCIDENT : reports
  USER o|--o{ INCIDENT : assigned
  INCIDENT ||--o{ TIMELINE_ENTRY : embeds
  USER ||--o{ ACTIVITY_LOG : performs
```

The service environment and incident timeline are embedded subdocuments, not separate MongoDB collections. Dashboard metrics are calculated from User, Project, Service, Deployment, Incident, and ActivityLog documents; no analytics warehouse or historical health-check collection is present.

## Authentication and authorization workflow

```mermaid
sequenceDiagram
  participant B as Browser
  participant API as Express
  participant Auth as Auth controller
  participant U as User model
  participant DB as MongoDB
  B->>API: POST /api/auth/register or /login
  API->>Auth: Validate and handle credentials
  Auth->>U: Find/create user
  U->>DB: Read/write user document
  Auth->>Auth: bcrypt compare/hash; sign JWT
  Auth-->>B: JWT + password-free user
  B->>API: Protected request with Authorization: Bearer token
  API->>API: JWT verify and load user
  API->>API: Role/resource access checks
  API-->>B: Resource response or 401/403/404
```

Registration always creates a Developer role. The Admin directory endpoint applies explicit server role authorization. Resource scoping is handled in controllers and access helpers: project owner/member relationships inform Developer visibility; related services, deployments, incidents, and audit logs use their relevant project/direct actor relationships. Admin-wide access is explicitly implemented on selected handlers.

## Admin and Developer workflows

```mermaid
flowchart LR
  Login["Sign in"] --> Role{"User role"}
  Role -->|admin| Admin["/admin workspace"]
  Admin --> ADash["Platform dashboard"]
  Admin --> Users["User directory"]
  Admin --> AdminOps["Projects, services, deployments, monitoring, incidents, activity, settings"]
  Role -->|developer| Dev["/dev workspace"]
  Dev --> DDash["Developer dashboard"]
  Dev --> DevOps["Accessible projects, services, deployments, monitoring, incidents, activity, settings"]
```

Admin and Developer use distinct dashboards and navigation layouts. Developer data is filtered to the user's authorized project/activity context where implemented. The dashboard API reports platform totals to Admin and project-scoped operational totals to Developer.

## Project, service, and deployment workflows

```mermaid
flowchart TD
  Project["Create or select accessible project"] --> Service["Register service and environment URLs"]
  Project --> Deploy["Record deployment version/status/environment"]
  Service --> Check{"User requests health check"}
  Check --> Request["HTTP GET configured check URL (timeout, max 3 redirects)"]
  Request --> Result["healthy for HTTP < 400; otherwise unhealthy"]
  Result --> Persist["Update environment status, checked time, response time"]
  Deploy --> Audit["Write activity record"]
  Service --> Audit
  Project --> Audit
```

Deployment records do not trigger a build or release. Service checks are user-triggered, persist only latest environment state, and do not have a check-history model or automatic periodic schedule.

## Incident lifecycle

```mermaid
stateDiagram-v2
  [*] --> open: Create incident
  open --> investigating: Update status
  investigating --> resolved: Update status / set resolvedAt
  open --> resolved: Update status / set resolvedAt
  resolved --> closed: Update status
  closed --> open: Update status
  open --> open: Append timeline note
  investigating --> investigating: Append timeline note
```

Incident status changes are stored on the Incident and append an embedded timeline entry. Timeline notes can be added through the timeline endpoint. No automatic incident alarm or notification is wired in.

## Dashboard and activity data

```mermaid
flowchart LR
  DB[("Users, Projects, Services, Deployments, Incidents, ActivityLogs")] --> Stats["GET /api/dashboard/stats"]
  Stats --> KPIs["Totals and success rate"]
  Stats --> Trend["Seven-day deployment counts"]
  Stats --> Severity["Incident count by severity"]
  Stats --> Recent["Recent activity"]
  Activity["GET /api/dashboard/activity"] --> Filter["Admin global / Developer own logs"]
  Filter --> DB
```

The endpoint returns computed values on request. The seven-day trend groups deployment records by day; success rate uses successful records divided by all deployments. Environment status counts are based on current Service environment documents, not a time series.

## Not in this architecture

No route, model, dependency, service, or startup code was found for persistent notifications, notification bell delivery, advanced analytics filters, alert rules, alarms, snooze/acknowledge workflows, browser notifications, sound preferences, quiet hours, scheduled monitoring, Socket.IO, PDF/CSV/Excel export, generated product reports, or report logo watermarks. These are not represented in diagrams as implemented components.
