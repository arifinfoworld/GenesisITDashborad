# IT Dashboard

A SaaS-style IT operations dashboard built as a Next.js 16 App Router application with TypeScript, PostgreSQL, and Prisma. The initial data source is a deterministic demo dataset; no live ITSM, infrastructure, or cloud-provider integrations are assumed.

## Architecture

- **Web and REST API:** Next.js App Router, with server-rendered pages and validated `/api` route handlers.
- **Database:** PostgreSQL, accessed through Prisma. PostgreSQL is the source of truth for tickets, inventory, time-series metrics, costs, and audit history.
- **Authentication and authorization:** NextAuth credentials and optional Google OAuth providers. A `Role` relation stores the Admin, Manager, Agent, and Viewer role and its permissions; API handlers reload the active role from PostgreSQL before authorizing each request.
- **Dashboard data:** KPI and chart queries are computed from the same filtered database records used by the modules. The seed data provides local development and demo coverage.
- **Mutations and audit:** Zod validates request bodies and query filters. Writes and their audit records are committed in the same Prisma transaction.
- **Client state and exports:** React Query polling and filter state power the dashboard and workspaces, which provide CSV, Excel, and PDF exports.
- **Deployment:** Docker Compose starts PostgreSQL locally; the Next.js application can run on the host or be containerized for deployment.

## Initial project structure

```text
src/
  app/api/             Auth, dashboard, capacity, ticket, inventory, reporting, and settings routes
  components/          Dashboard widgets, module workspaces, navigation, and shared UI
  lib/api/             Permission checks, validation helpers, audit transactions, collections
  lib/dashboard/       Pure KPI calculations
  lib/                 Prisma client, authentication, and validation schemas
  hooks/               Client-side query and interaction hooks
prisma/
  schema.prisma        PostgreSQL models, relations, and indexes
  migrations/          Checked-in initial PostgreSQL migration
  seed.ts              Repeatable demo-data seed
tests/                 API route and KPI unit tests
```

The architecture/schema, backend, and initial responsive UI phases are implemented.

## Database design

The Prisma schema includes the requested User, Role, Department, Ticket, TicketComment, Server, Metric, Application, CloudService, CloudCost, Asset, SLAPolicy, Incident, Report, AuditLog, and Notification models. It also includes NextAuth adapter models, configurable dashboard thresholds, and alert rules.

Important relationships and constraints:

- Each user has a required role and an optional department. Tickets retain their requester and optionally reference an assignee, department, and SLA policy.
- Applications and servers own time-series metrics. Metrics are indexed by subject, metric type, and timestamp for chart queries.
- Cloud costs are monthly and unique per service/year/month. Assets have unique inventory tags and optional user/department assignments.
- Audit records preserve before/after JSON snapshots and can outlive a deleted actor. Notifications cascade with their recipient.
- Common list, status, date, and foreign-key query paths have indexes. Destructive relations use explicit delete behavior.

## Backend API

The backend includes:

- `GET /api/dashboard` for filter-aware KPI and chart data.
- `GET /api/capacity` for 30-day daily-average compute, storage, and network metrics.
- NextAuth handlers at `/api/auth/[...nextauth]`; credentials use the seeded or administrator-created email/password account. Google sign-in is enabled when both OAuth environment variables are set; new Google users receive the Viewer role.
- Ticket CRUD at `/api/tickets` and `/api/tickets/:id`, plus ticket comments and bulk status/priority/assignee updates.
- CRUD collections for servers, applications, assets, cloud services and costs, incidents, reports, users, roles, departments, SLA policies, alert rules, and dashboard thresholds. Collection endpoints support bounded pagination, sorting, search, and resource-specific filters.
- Read-only metric and audit-log endpoints, plus per-user notification listing and read/delete operations.
- `POST /api/scheduled-jobs/run` evaluates enabled alert rules and due recurring reports, creates deduplicated in-app notifications, advances report schedules, and writes audit events. It requires a bearer token matching `SCHEDULER_SECRET`.

Collection responses use `{ data, total, page, pageSize }`; validation, authorization, missing records, conflicts, and server failures return explicit error codes. Mutations write an audit snapshot in the same transaction as the underlying change.

## Web interface

- The dashboard includes six KPI cards, service availability, service-desk activity, infrastructure utilization, application health, cloud costs, request status, SLA heatmap, incident severity, and recent incidents.
- Sidebar modules provide searchable, sortable, paginated operational tables with create/edit/delete dialogs. Ticket lists also support bulk status changes. Dashboard health bands use configurable Settings thresholds.
- Ticket details show requester/assignee context, a live SLA countdown, and the staff-only internal-note/comment thread. SLA Tracking compares rolling 30-day compliance with response and resolution targets by priority.
- Table workspaces support CSV/XLSX imports with row-level validation, searchable/sortable pagination, and CSV/Excel/PDF export of the current page. Dashboard data refreshes every 30 seconds; capacity charts show daily averages over the most recent 30 days.
- Scheduled job execution is in-app only. A scheduled report produces a due notification and advances its next-run time; report data is exported from the Reports workspace rather than stored as an attachment.
- Settings pages include users, roles, departments, cloud services, alert rules, dashboard thresholds, and an actor-filterable audit log. API permissions remain authoritative; a user's access is enforced by the backend.
- The UI includes loading and error states, empty states, responsive layouts, and theme toggling.

## Local setup

Prerequisites: Node.js 20.19+ in the 20.x line, 22.13+ in the 22.x line, or 24+, npm, and Docker Desktop (or a local PostgreSQL 16 instance).

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create local configuration:

   ```sh
   Copy-Item .env.example .env
   ```

   Set `NEXTAUTH_SECRET` to a secure random value. Google sign-in also requires OAuth credentials in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; leave these blank when only using credentials sign-in.

3. Start PostgreSQL using either option:

   ```sh
   # Docker Compose (portable option)
   docker compose up -d postgres

   # Or, on this Windows workstation with the separate user-local PostgreSQL install:
   npm run db:start:local
   ```

4. Generate the Prisma client, apply the initial development migration, and seed:

   ```sh
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

   The user-local Windows PostgreSQL instance listens only on `127.0.0.1:5433`; its generated database credentials and auth secrets are stored in the ignored `.env` file. Start it again after a reboot with `npm run db:start:local`, and stop it with `npm run db:stop:local`.

5. Run checks:

   ```sh
   npm run typecheck
   npm run lint
   npm test
   ```

6. Start the development server:

   ```sh
   npm run dev
   ```

The seed creates 300 tickets, 30 servers, 25 applications, 96 monthly cloud-cost records (8 services × 12 months), and 150 assets, plus related users, roles, departments, metrics, and sample incidents.

### Demo credentials

- Email: `admin@example.com`
- Password: `ChangeMe123!`

The demo password is for local development only. Replace it before exposing any environment to other users.

### Scheduled in-app jobs

Set `SCHEDULER_SECRET` to a separate random secret of at least 32 characters, then configure a trusted scheduler to send a `POST` to `/api/scheduled-jobs/run` every five minutes with `Authorization: Bearer <SCHEDULER_SECRET>`. Scheduled report records must have a recurring frequency and a `nextRunAt` value. Alert notifications are deduplicated per rule and user for one hour.

### Containerized run

The Compose stack builds the production Next.js image, starts PostgreSQL, waits for the database health check, and applies checked-in migrations before starting the web app.

```powershell
Copy-Item .env.example .env
# Set NEXTAUTH_SECRET in .env to a unique random value.
docker compose up --build -d
docker compose run --rm migrate npm run db:seed
```

Open `http://localhost:3000`. To stop the stack, run `docker compose down`; add `-v` only when intentionally deleting the local PostgreSQL volume.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `NEXTAUTH_URL` | Canonical application URL |
| `NEXTAUTH_SECRET` | Session/JWT signing secret |
| `SCHEDULER_SECRET` | Bearer secret for scheduled in-app alert/report jobs |
| `GOOGLE_CLIENT_ID` | Optional Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Optional Google OAuth client secret |

## Remaining work

1. Architecture, schema, and demo seed — complete.
2. Authentication, role/permission checks, validated REST endpoints, audit logging, and API/KPI tests — complete.
3. Dashboard, capacity charts, and operational/settings module workspaces — implemented.
4. End-to-end PostgreSQL/Docker verification remains to be run in an environment with Docker or a PostgreSQL service.
#   G e n e s i s I T D a s h b o r a d  
 #   G e n e s i s I T D a s h b o r a d  
 