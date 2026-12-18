# DeployX architecture diagram sources

The following Mermaid sources describe components present in this checkout. They intentionally omit unimplemented notification, alert/alarm, report export, Socket.IO, and scheduled-worker components.

## 1. MERN component architecture

```mermaid
flowchart LR
  User["Admin or Developer"] --> Client["React + Vite"]
  Client --> Axios["Axios /api"]
  Axios --> API["Express REST API"]
  API --> Auth["JWT and role middleware"]
  API --> Controllers["Controllers and access helpers"]
  Controllers --> Models["Mongoose"]
  Models --> DB[("MongoDB")]
  Controllers --> Probe["On-demand HTTP health check"]
```

## 2. Browser/API request flow

```mermaid
sequenceDiagram
  participant UI as React page
  participant HTTP as Axios
  participant API as Express
  participant Handler as Route/controller
  participant DB as MongoDB
  UI->>HTTP: GET/POST/PUT/DELETE /api
  HTTP->>HTTP: Add Bearer JWT if stored
  HTTP->>API: HTTP request
  API->>API: Authenticate and validate
  API->>Handler: Dispatch request
  Handler->>DB: Query or update Mongoose model
  DB-->>Handler: Result
  Handler-->>API: JSON and HTTP status
  API-->>HTTP: Response
  HTTP-->>UI: Data or rejected request
```

## 3. MongoDB relationships

```mermaid
erDiagram
  USER ||--o{ PROJECT : owns
  USER }o--o{ PROJECT : member
  PROJECT ||--o{ SERVICE : contains
  USER ||--o{ SERVICE : owns
  PROJECT ||--o{ DEPLOYMENT : includes
  SERVICE o|--o{ DEPLOYMENT : optional_target
  USER ||--o{ DEPLOYMENT : deployed_by
  PROJECT ||--o{ INCIDENT : includes
  SERVICE o|--o{ INCIDENT : optional_service
  USER ||--o{ INCIDENT : reported_by
  USER o|--o{ INCIDENT : assigned_to
  INCIDENT ||--o{ INCIDENT_TIMELINE : embeds
  USER ||--o{ ACTIVITY_LOG : actor
```

## 4. Authentication and access flow

```mermaid
flowchart TD
  Credentials["Register/login request"] --> Validate["express-validator"]
  Validate -->|valid| User["MongoDB User"]
  User --> Password["bcrypt hash/compare"]
  Password --> JWT["Sign or verify JWT"]
  JWT --> Role{"Admin or Developer"}
  Role --> Admin["Admin routes and platform access"]
  Role --> Dev["Developer routes and project scoping"]
  Role --> Fail["401/403/404 as appropriate"]
```

## 5. Admin and Developer workspaces

```mermaid
flowchart LR
  Auth["Authenticated user"] --> Role{"Role"}
  Role --> Admin["AdminLayout"]
  Admin --> AdminDashboard["AdminDashboard"]
  Admin --> AdminRoutes["Users, projects, services, deployments, monitoring, incidents, activity, settings"]
  Role --> Developer["DeveloperLayout"]
  Developer --> DevDashboard["DeveloperDashboard"]
  Developer --> DevRoutes["Projects, services, deployments, monitoring, incidents, activity, settings"]
```

## 6. Project/service/deployment/health workflow

```mermaid
flowchart TD
  Project["Create/select accessible project"] --> Service["Register service"]
  Service --> Env["Configure environment URL and optional check URL"]
  Env --> UserCheck["User requests health check"]
  UserCheck --> HTTP["Axios HTTP GET with timeout and redirect limit"]
  HTTP --> State["Map response to healthy/unhealthy"]
  State --> Persist["Save current status, checked time, response time"]
  Project --> Release["Record deployment"]
  Release --> Audit["Write activity log"]
  Service --> Audit
```

## 7. Incident lifecycle

```mermaid
stateDiagram-v2
  [*] --> open: Create incident
  open --> investigating: Update status
  investigating --> resolved: Update status
  open --> resolved: Update status
  resolved --> closed: Update status
  closed --> open: Reopen by status update
  open --> open: Append timeline note
```

## 8. Dashboard statistics and activity

```mermaid
flowchart LR
  Collections[("Users, Projects, Services, Deployments, Incidents, ActivityLogs")] --> Controller["dashboardController"]
  Controller --> Stats["Totals and deployment success rate"]
  Controller --> Week["Seven-day deployment trend"]
  Controller --> Severity["Incident severity counts"]
  Controller --> Recent["Recent activity feed"]
  Controller --> UserCounts["Admin-only account counts"]
```

## 9. Activity log workflow

```mermaid
sequenceDiagram
  participant User
  participant Controller
  participant Logger as logActivity helper
  participant DB as MongoDB ActivityLog
  User->>Controller: Create/update/delete/check health
  Controller->>Logger: actor, action, resource, details, IP
  Logger->>DB: Persist activity record
  User->>Controller: Request activity feed
  Controller->>DB: Query own logs or Admin-wide logs
  DB-->>Controller: Sorted and limited records
  Controller-->>User: JSON activity list
```

## 10. Monitoring behavior boundary

```mermaid
flowchart LR
  Page["Monitoring page"] --> Click["User clicks check"]
  Click --> API["POST /api/services/:id/health-check"]
  API --> Read["Read environment URLs"]
  Read --> Request["HTTP request per environment"]
  Request --> Update["Update latest environment state"]
  Update --> Mongo[("Service document")]
  Mongo --> UI["Return current service record"]
```

This sequence is request-driven. There is no timer, job queue, continuous checker, recovery event processor, or history series.
