# Aptixon Unified Web Platform

A full-stack Aptixon application built with Next.js, Express, PostgreSQL, and Prisma.

## Project summary

The platform combines a responsive corporate website with Aptixon's Infotech, Eventra, and Sports business areas. It includes public pages, registration and login, portal interfaces, quote submission, administrator management, and PostgreSQL-backed data storage.

## Technology stack

- Frontend: Next.js App Router, React, TypeScript, CSS
- Backend: Express 5, TypeScript, Zod
- Database: PostgreSQL and Prisma
- Authentication: bcrypt password hashing and database-backed HTTP-only sessions
- Email: optional Nodemailer SMTP integration
- Development database: Docker Compose with PostgreSQL 16

## Project structure

```text
app/                    Next.js routes and layouts
components/             Pages and reusable frontend components
backend/src/            Express API and backend modules
backend/src/config/     Environment and database configuration
backend/src/middleware/ Authentication, validation, CORS, and rate limiting
backend/src/modules/    Feature routes, controllers, schemas, and services
lib/                    Shared frontend utilities
prisma/schema.prisma    Database schema
prisma/migrations/      PostgreSQL migrations
public/images/          Static images
```

## End-to-end project handoff

This section describes how the project runs and how a request travels through the frontend, API, and database. It is intended as the first read for a team taking over the codebase.

### 1. Start the application locally

1. Install Node.js 20.9 or newer, npm, and Docker Desktop (or have PostgreSQL 16 available).
2. Install project dependencies and create the local environment file:

   ```powershell
   npm install
   Copy-Item .env.example .env
   ```

3. Configure `DATABASE_URL`, `DIRECT_URL`, `FRONTEND_URL`, and `NEXT_PUBLIC_API_URL` in `.env`. For the local Compose database, use:

   ```dotenv
   FRONTEND_URL=http://localhost:3000
   NEXT_PUBLIC_API_URL=http://localhost:5002
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/aptixon?schema=public
   DIRECT_URL=postgresql://postgres:postgres@localhost:5432/aptixon?schema=public
   ```

4. Start the PostgreSQL service:

   ```powershell
   docker compose up -d postgres
   ```

5. Apply the checked-in migrations to the database:

   ```powershell
   npx prisma migrate dev
   ```

6. In terminal 1, start the API:

   ```powershell
   npm run backend:dev
   ```

   The backend loads and validates its environment, connects to PostgreSQL through Prisma, provisions the configured administrator if admin credentials are present, and listens on `PORT` (default `5002`).

7. In terminal 2, start the frontend:

   ```powershell
   npm run dev
   ```

   The frontend runs at `http://localhost:3000`. Its browser-side API requests use `NEXT_PUBLIC_API_URL`.

8. Check `http://localhost:5002/api/v1/health`, then follow the user journeys below.

To stop local PostgreSQL, run `docker compose down`. Adding `-v` removes the database volume and its stored data.

### 2. Request lifecycle

For browser/API features, the typical request path is:

1. A route is rendered by Next.js. The public route is mapped in `next.config.ts` and resolved by `app/page.tsx`.
2. An interactive component collects input or loads data.
3. The component calls the API using `NEXT_PUBLIC_API_URL`. Authenticated requests send cookies with `credentials: "include"`.
4. Express applies security headers, CORS, JSON parsing, cookies, and the general `/api` rate limiter.
5. The route applies any feature-specific rate limiter, authentication/role checks, trusted-origin checks, and Zod validation.
6. A controller calls the feature service.
7. The service uses Prisma to read or update PostgreSQL.
8. The controller returns a JSON response; the frontend validates expected fields and updates the UI or displays an error.

Route middleware order is important: administrator APIs must authenticate and authorize the request on the backend, regardless of what the frontend displays.

### 3. Customer and public workflows

#### Infotech quote to administrator Kanban

1. Customer opens `/businesses/infotech` and follows the quote link to `/businesses/infotech/request-a-quote`.
2. The browser validates required values and requires at least one feature selection.
3. The form sends `POST /api/v1/quotes`.
4. The backend applies form rate limiting and validates the payload with the quote Zod schema.
5. The quote service creates a `WebsiteRequirement` record with a generated `APT-YYYYMMDD-XXXXXXXX` reference, normalized email, submitted requirements, default `NEW` status, and a default estimated completion date five days after submission.
6. The API returns the reference number and the frontend displays confirmation.
7. An administrator signs in and opens `/admin/kanban`. The board loads the quote list from `GET /api/v1/admin/quotes`.
8. When the administrator opens a card, the board loads its full details and status history from `GET /api/v1/admin/quotes/:id`.
9. Status changes are sent to `PATCH /api/v1/admin/quotes/:id/status`; estimated completion date changes are sent to `PATCH /api/v1/admin/quotes/:id/estimated-completion-date`.
10. The API stores changes in PostgreSQL and the UI refreshes its card state.

Status values are `NEW`, `IN_PROGRESS`, `UNDER_REVIEW`, `COMPLETED`, and `CANCELLED`. The backend requires a reason when transitioning into or out of `CANCELLED`. Status history is recorded for cancellation-related transitions and completion; not every ordinary status move creates a history row.

#### Registration and administrator authentication

1. Registration sends `POST /api/v1/auth/register`. Public registration always creates a `USER`; it cannot create an administrator.
2. Login sends `POST /api/v1/auth/login` with email, password, and the selected account type.
3. The API rate-limits failed login attempts, verifies the bcrypt password and active account, and requires the account role to match the requested account type.
4. On success, the server creates a database session and sets an HTTP-only `aptixon_session` cookie. Only a hash of the random session token is stored in the `Session` table.
5. Protected requests read that cookie. `GET /api/v1/auth/me` returns the active user's profile after the session is verified and its activity timestamp updated.
6. Sessions expire after five minutes idle or one hour absolute. Expiry is enforced atomically against the database clock; expired rows are deleted when observed. The HttpOnly cookie is not cleared by an auth response, preventing a delayed response from erasing a newer login's shared browser cookie.
7. `POST /api/v1/auth/logout` sends the non-secret `sessionGeneration` returned by login or `/auth/me`. The server revokes only the matching session, so an old tab cannot revoke a newer session sent in the shared cookie.
8. Successful logins publish the non-secret session generation to other tabs for revalidation. Cross-tab messages never include cookies, session tokens, passwords, or credentials.

For production, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` on the backend. On startup, the backend creates the configured active admin if absent. If the matching active account exists, it synchronizes its password and revokes existing sessions if that password changed. A configured email belonging to a non-admin or inactive account prevents successful startup.

#### Contact enquiries

The contact form sends a validated request with a UUID request key to `POST /api/v1/contact`. The server chooses the recipient from the validated enquiry category; browser-supplied recipient addresses are not accepted. The submission is persisted before SMTP is contacted. Successful delivery sets `SENT`; a delivery failure sets `EMAIL_FAILED` and retains the submission for a retry with the same request key. Concurrent retries are claimed atomically, and a completed request key does not send a second email.

The current contact request schema accepts full name, email, enquiry category, subject, and message. Although `ContactSubmission` has an optional phone column, the current contact schema and service do not accept or persist a phone number.

| Enquiry category | Recipient | Subject behavior |
| --- | --- | --- |
| Technology & Services | `infotech@aptixon.com` | Includes category and entered subject |
| Sports & Games | `administrator@aptixon.com` | Includes category and entered subject |
| Eventra | `administrator@aptixon.com` | Includes category and entered subject |
| General enquiry | `administrator@aptixon.com` | Includes category and entered subject |

SMTP variables are optional for backend startup, but all five required SMTP settings must be configured for email delivery. `SMTP_FROM` must be a sender address verified with the SMTP provider. If SMTP is missing or delivery fails, the visitor is told the submission was received but not delivered; the saved record remains available for retry or administrative follow-up. Configure and verify SMTP before enabling the contact form in a deployed environment.

#### Eventra events

- Public clients load published events from `GET /api/v1/events`.
- Administrators manage the full event list through `/api/v1/admin/eventra-events`.
- Admin operations support `GET` list, `POST` create, `PATCH /:id` update, `PATCH /:id/publish` publish/unpublish, and `DELETE /:id` remove.
- Admin routes require a valid session and `ADMIN` role; mutations also require the configured trusted frontend origin.
- Event records include title, category, venue, description, publish state, start time, and optional end time.

#### Sports events and registrations

- Public clients load published events from `GET /api/v1/sports-events`.
- A participant registers with `POST /api/v1/sports-events/:id/register`.
- Registration is accepted only for an existing published event whose start time is still in the future. Duplicate email registrations for the same event are rejected.
- Administrators manage events through `/api/v1/admin/sports-events`, and registrations through `GET /api/v1/admin/sports-events/registrations`.
- Admin event routes support list, create, update, publish/unpublish, and delete. Admin mutations require authentication, administrator role, and trusted origin.
- Sports event data includes sport, team size, age category, state, game area, description, publication state, and schedule.

### 4. Data ownership and persistence

| Model | Purpose |
| --- | --- |
| `User` | Registered user/admin identity, role, active state, and password hash |
| `Session` | Hashed session token, owner, creation/last-activity timestamps, and expiry |
| `WebsiteRequirement` | Infotech quote data, reference, status, and estimated date |
| `WebsiteRequirementStatusHistory` | Selected status transitions, reason, actor, and timestamp |
| `ContactSubmission` | Contact form data and delivery status |
| `EventraEvent` | Eventra event content, schedule, and publish state |
| `SportsEvent` | Sports event content, schedule, and publish state |
| `SportsRegistration` | Participant details related to a sports event |

Prisma models and migrations are the source of truth for the database shape. Make schema changes through Prisma migrations, not only by editing a remote database manually.

### 5. Pages that are prototypes versus database-backed workflows

The corporate pages, business landing pages, Infotech quote form, authentication, Infotech Kanban quote workflow, Eventra event APIs/admin UI, Sports event APIs/admin UI, and public sports registration endpoint are implemented.

Do not assume every portal screen is connected to the database:

- `/admin` uses a static demonstration dashboard; its figures and sample event rows are not live operational data.
- `/employee` displays a maintenance message.
- `/worker` is a client-side demonstration with sample content/actions.
- Authentication and the Infotech work-management board are backend-backed, but the employee/worker workforce functions (attendance, timesheets, reimbursements, KYC, payouts, etc.) are not implemented as production workflows.
- The Infotech, Eventra, and Sports business pages are frontend experiences; data-backed event operations are provided by their APIs and administrator sections.

### 6. Build, run, and smoke-test handoff

Build the frontend:

```powershell
npm run build
npm start
```

Build and run the backend:

```powershell
npm run backend:build
npm run backend:start
```

The repository currently has no dedicated `test` npm script or checked-in `*.test.*` / `*.spec.*` suite. Minimum manual smoke checks after setup:

1. Open the public homepage and each public route listed below.
2. Confirm `GET /api/v1/health` succeeds.
3. Submit an Infotech quote and confirm a reference number is returned.
4. Sign in as an admin and verify the submitted quote appears in `/admin/kanban`.
5. Update its status and estimated date, then reload to confirm persistence.
6. With SMTP configured, submit a contact enquiry and confirm delivery plus `SENT` status.
7. Create/publish an Eventra or Sports event as admin and confirm it appears in the corresponding public event list.
8. Register for a future published sports event and verify the registration appears in the admin registrations list.
9. Verify a non-admin cannot access admin API routes and that expired sessions are redirected to login.

### 7. Deployment and handoff responsibilities

For a deployed environment, the receiving team needs to:

1. Provision the frontend host, backend host, and PostgreSQL database.
2. Set private environment variables on the backend; set only the public API origin in `NEXT_PUBLIC_API_URL` for the frontend.
3. Set `FRONTEND_URL` to the exact deployed frontend origin. Production requires HTTPS and does not permit localhost.
4. Configure both production admin variables and validate the bootstrap account carefully.
5. Configure all SMTP variables together and verify deliverability.
6. Run `npx prisma migrate deploy` against the target database before starting the backend.
7. Build and deploy frontend and backend artifacts using the scripts below.
8. Configure TLS, database backups, monitoring, log collection, and secret rotation in the hosting platform.
9. Run the smoke checks above against the deployed environment.

Supabase support currently means using its PostgreSQL connection strings with Prisma. This repository does not use Supabase Auth, the Supabase JavaScript client, Supabase Storage, or Supabase-specific row-level security policies. Do not copy a sample connection URL into production; use the actual project connection settings and keep passwords private.

### 8. Code ownership map

| Area | Main source paths |
| --- | --- |
| Frontend route mapping and rewrite configuration | `app/page.tsx`, `next.config.ts` |
| Shared layout/navigation | `components/layout/` |
| Corporate and business pages | `components/pages/` |
| Frontend API URL and auth helpers | `lib/api-url.ts`, `lib/auth.ts` |
| API middleware and app assembly | `backend/src/app.ts`, `backend/src/middleware/` |
| Auth/session lifecycle | `backend/src/modules/auth/` |
| Infotech requirement submission | `backend/src/modules/quote/` |
| Admin quote/Kanban endpoints | `backend/src/modules/admin/` |
| Contact persistence/email | `backend/src/modules/contact/` |
| Eventra and Sports APIs | `backend/src/modules/eventra/`, `backend/src/modules/sports/` |
| Database schema and migrations | `prisma/schema.prisma`, `prisma/migrations/` |

# Milestone 1: UI, Routing, and Backend Foundation

## Overview

Milestone 1 establishes the complete public interface, routing structure, backend foundation, database models, authentication foundation, validation, and security middleware.

Delivered at this stage:

- Responsive Next.js frontend
- Corporate and business pages
- Application routing and navigation
- Express REST API modules
- PostgreSQL database models and migrations
- Quote and contact form integration
- Registration and login infrastructure
- Session handling
- Password hashing
- Environment validation
- CORS, Helmet, body limits, and rate limiting

## Technology implementation

### Frontend

- Next.js App Router
- React
- TypeScript
- Shared application shell
- Responsive page layouts
- Session-aware account navigation
- Toast notifications
- Loading, success, and error states

### Backend

- Node.js
- Express 5
- TypeScript
- Zod validation
- Prisma ORM
- PostgreSQL
- bcrypt
- cookie-parser
- Helmet
- CORS
- Nodemailer

## Public and business routes

| Route | Description |
| --- | --- |
| `/` | Corporate homepage |
| `/about` | About Aptixon |
| `/businesses` | Business overview |
| `/projects` | Projects |
| `/careers` | Careers |
| `/contact` | Contact form |
| `/login` | Login |
| `/register` | User registration |
| `/businesses/infotech` | Aptixon Infotech |
| `/businesses/infotech/request-a-quote` | Infotech quote form |
| `/businesses/infotech/user_dashboard` | Infotech user dashboard |
| `/businesses/eventra` | Aptixon Eventra |
| `/businesses/sports` | Aptixon Sports |
| `/admin` | Administrator dashboard |
| `/admin/kanban` | Administrator Kanban workspace |
| `/employee` | Employee portal |
| `/worker` | Worker portal |

The routes are mapped through the Next.js `rewrites` configuration in `next.config.ts`.

## Frontend implementation

The complete public website shell includes:

- Corporate homepage content
- About, careers, projects, contact, and business pages
- Aptixon Infotech, Eventra, and Sports sections
- Login and registration interfaces
- Shared navigation and application layout
- Administrator, employee, and worker portal layouts
- Responsive CSS
- Client-side loading and error handling
- Session-expired and login-required redirects

Public forms submit to the backend instead of relying only on browser-side state.

## Backend API structure

The Express server exposes feature APIs under `/api/v1`.

| Route group | Responsibility |
| --- | --- |
| `/api/v1/auth` | User registration, login, logout, and current-user lookup |
| `/api/v1/contact` | Contact-submission submission |
| `/api/v1/quotes` | Infotech quote/requirement submission |
| `/api/v1/events` | Public and administrator Eventra operations |
| `/api/v1/sports-events` | Sports events and registrations |
| `/api/v1/admin` | Administrator operations |
| `/api/v1/admin/eventra-events` | Eventra administration |
| `/api/v1/admin/sports-events` | Sports administration |

Health endpoints:

- `GET /`
- `GET /api/v1/health`

## Database foundation

Prisma models the following data in PostgreSQL:

- Website requirements
- Website requirement status history
- Contact submissions
- Eventra events
- Sports events
- Sports registrations
- Users
- Sessions

Database migrations are located in `prisma/migrations/`.

The local development database runs through Docker Compose on PostgreSQL 16. The same Prisma setup can point to a hosted PostgreSQL database such as Supabase.

## Authentication foundation

The backend authentication foundation includes:

- Public user registration
- Email and password login
- Account-type validation
- bcrypt password hashing
- Database-backed sessions
- HTTP-only session cookies
- Current-user lookup through `/api/v1/auth/me`
- Logout and session deletion
- Administrator role verification
- Dedicated login-rate limiting
- Configured production administrator provisioning

Frontend role checks improve navigation, but backend middleware enforces protected access.

## Validation and security

Milestone 1 includes:

- Zod request schemas
- Central API error handling
- Validation middleware
- CORS restricted to `FRONTEND_URL`
- Helmet security headers
- Disabled `X-Powered-By`
- JSON body-size limits
- Login and API rate limiters
- Password validation
- Private environment validation
- Secure production cookie settings
- Trusted origin checks for state-changing administrator operations

## Contact and quote forms

### Contact form

The contact form submits to the backend. SMTP variables are optional for starting the API, but all five required SMTP settings must be configured for email delivery. Enquiries are stored before delivery, and failed deliveries remain available for retry using the same request key.

The backend routes enquiries to:

- Technology & Services: `infotech@aptixon.com`
- Sports & Games: `administrator@aptixon.com`
- Eventra: `administrator@aptixon.com`
- General enquiries: `administrator@aptixon.com`

### Infotech quote form

The quote form collects:

- Full name and company
- Email and phone
- Website type
- Page count
- Features
- Budget
- Timeline
- Domain status
- Hosting status
- Content status
- Design preference
- Additional requirements

After successful submission, the backend stores the requirement and returns a unique reference number.

## Milestone 1 setup

```powershell
npm install
Copy-Item .env.example .env
docker compose up -d postgres
npx prisma migrate dev
npm run backend:dev
npm run dev
```

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:5002`
- Health: `http://localhost:5002/api/v1/health`

## Milestone 1 completion status

Completed:

- Corporate website UI
- Public and business routing
- Responsive navigation
- Login and registration UI
- Portal interfaces
- Quote and contact UI
- Express API structure
- Prisma database schema
- PostgreSQL migrations
- Request validation
- Authentication foundation
- Session handling
- Security middleware
- Docker local database setup

# Milestone 2: Aptixon Infotech, Administrator Login, and Kanban Workspace

## Overview

Milestone 2 completes the Aptixon Infotech operations workflow with working frontend and backend functionality:

- Aptixon Infotech public page
- Infotech quote and requirement submission
- Administrator login
- Server-validated administrator sessions
- Protected Kanban workspace
- Requirements converted into task cards
- Task status workflow
- Estimated completion dates
- Cancellation reasons
- Status-change history
- Venture-aware administrator navigation

## Aptixon Infotech page

The Infotech page includes:

- Technology-focused hero section
- Aptixon Infotech overview
- Fast delivery benefit
- Secure and scalable benefit
- Expert team benefit
- Ongoing support benefit
- Service presentation
- Four-step process:
  - Discover
  - Plan and Design
  - Develop
  - Launch
- Project call-to-action
- Request-a-quote button

## Quote-request workflow

The customer workflow is:

1. Open `/businesses/infotech`.
2. Review the Infotech services and process.
3. Open `/businesses/infotech/request-a-quote`.
4. Complete the website requirement form.
5. Select at least one required feature.
6. Submit the form to `POST /api/v1/quotes`.
7. The backend validates the request with Zod.
8. Prisma stores the requirement in PostgreSQL.
9. The form displays the generated reference number.

The frontend handles validation, loading, success, inline errors, and toast notifications.

## Administrator login

The login page supports user and administrator account types.

The administrator workflow is:

1. Open `/login`.
2. Select **Admin**.
3. Enter the administrator email and password.
4. Submit `POST /api/v1/auth/login`.
5. The backend verifies credentials and the administrator role.
6. The backend creates a database session.
7. An HTTP-only session cookie is returned.
8. Open `/admin/kanban`.
9. The frontend calls `/api/v1/auth/me`.
10. The Kanban board renders only after administrator verification.

A normal user is redirected away from the administrator workspace. An unauthenticated user is redirected to login.

## Kanban board

The administrator workspace is implemented in:

- `components/pages/admin/kanban-page.tsx`
- `components/pages/admin/admin-tasks-page.tsx`
- `components/pages/admin/admin-tasks-page.css`

It provides five workflow columns:

| Status | Kanban column |
| --- | --- |
| `NEW` | To Do |
| `IN_PROGRESS` | In Progress |
| `UNDER_REVIEW` | Review |
| `COMPLETED` | Done |
| `CANCELLED` | Cancelled |

Board features include:

- Requirement/task cards
- Task search
- Venture navigation
- Infotech, Eventra, and Sports workspaces
- Requirement detail view
- Status changes
- Cancellation reason entry
- Estimated completion-date updates
- Status-change history
- Administrator identity recorded for status changes

## Frontend implementation

### Infotech page

The public page is defined in `components/pages/businesses/infotech-page.tsx`. It uses Next.js `Image` and `Link` components and the shared Infotech services component.

### Quote form

The quote form is defined in `components/pages/businesses/infotech-quote-form.tsx`. It uses controlled fields, feature selection, API submission, loading state, success state, and error reporting.

### Administrator login

The login page is defined in `components/pages/login-page.tsx`. It submits account type, email, and password to the backend and handles role-based redirection.

### Administrator verification

Before rendering the Kanban board, `kanban-page.tsx` verifies the session using `/api/v1/auth/me`.

## Backend implementation

### Authentication endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Register a normal user |
| `POST` | `/api/v1/auth/login` | Login a user or administrator |
| `POST` | `/api/v1/auth/logout` | Logout and revoke the matching session generation |
| `GET` | `/api/v1/auth/me` | Return the current authenticated user |

Authentication behavior includes:

- Zod request validation
- Login rate limiting
- bcrypt password verification
- Role-aware login
- Session persistence
- HTTP-only cookies
- Session middleware
- Idle and absolute session expiry
- Session revocation
- Production administrator provisioning

### Infotech quote and administrator endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/v1/quotes` | Submit an Infotech requirement |
| `GET` | `/api/v1/admin/quotes` | List Infotech requirements |
| `GET` | `/api/v1/admin/quotes/:id` | Get requirement details |
| `PATCH` | `/api/v1/admin/quotes/:id/status` | Update requirement status |
| `PATCH` | `/api/v1/admin/quotes/:id/estimated-completion-date` | Update the estimated completion date |

The public quote endpoint uses form validation and rate limiting.

Administrator endpoints require:

- An active authenticated session
- The `ADMIN` role
- A trusted frontend origin for state-changing operations

## Requirement database model

Each `WebsiteRequirement` stores:

- Unique reference number
- Full name
- Optional company name
- Email
- Phone
- Website type
- Page count
- Features
- Budget
- Timeline
- Domain status
- Hosting status
- Content status
- Design preference
- Additional requirements
- Estimated completion date
- Current status
- Status-change reason
- Creation and update timestamps

Selected status changes are stored in `WebsiteRequirementStatusHistory` with:

- Previous status
- New status
- Optional reason
- Change timestamp
- Administrator identifier

The workflow is supported by the `User` and `Session` models.

## Kanban status workflow

The available statuses are `NEW`, `IN_PROGRESS`, `UNDER_REVIEW`, `COMPLETED`, and `CANCELLED`. The API validates the status value but does not enforce a fixed sequence between the non-cancelled statuses. Moving into or out of `CANCELLED` requires a reason. Status history is written for cancellation-related transitions and transitions to `COMPLETED`; routine moves between other statuses are not currently recorded in history.

## Supabase and database deployment

The application uses PostgreSQL and Prisma. It is compatible with a PostgreSQL database hosted by Supabase.

Current local setup:

- PostgreSQL 16 in Docker Compose
- Prisma migrations
- `DATABASE_URL` for database operations
- `DIRECT_URL` for direct Prisma operations

Example Supabase environment values:

```dotenv
DATABASE_URL=postgresql://postgres.PROJECT_ID:PASSWORD@HOST:5432/postgres?pgbouncer=true
DIRECT_URL=postgresql://postgres.PROJECT_ID:PASSWORD@HOST:5432/postgres
```

After configuring hosted database credentials:

```powershell
npx prisma migrate deploy
npm run backend:build
npm run backend:start
```

No Supabase JavaScript SDK, Supabase Auth, or Supabase storage integration is currently used.

Authentication remains implemented through the Express API and database-backed HTTP-only sessions.

## Environment variables

The following table covers every environment variable currently read by application code and validated by the backend. `.env.example` contains a template for them.

| Variable | Used by | Required/default | Purpose and constraints |
| --- | --- | --- | --- |
| `NODE_ENV` | Backend, Next.js | Optional; defaults to `development` in backend config | Accepted values: `development`, `production`, `test`. Controls logging and production cookie/security behavior. |
| `PORT` | Backend | Optional; defaults to `5002` | Positive integer port for the Express API. |
| `DATABASE_URL` | Backend Prisma client | Required | PostgreSQL connection URL used by the running API. |
| `DIRECT_URL` | Backend config validation, Prisma CLI | Required by backend config; Prisma CLI falls back to `DATABASE_URL` if absent | Direct PostgreSQL URL used by `prisma.config.ts` for schema/migration commands. |
| `FRONTEND_URL` | Backend | Required | Valid frontend origin allowed by CORS and trusted-origin checks. In production it must use HTTPS and cannot be localhost. |
| `NEXT_PUBLIC_API_URL` | Frontend | Required when frontend API calls run | Public API base URL used by browser-side code. Do not put credentials in this URL. |
| `ADMIN_EMAIL` | Backend | Optional in development; required in production | Valid email for the configured administrator. Must be set together with `ADMIN_PASSWORD`; normalized to lowercase. |
| `ADMIN_PASSWORD` | Backend | Optional in development; required in production | Configured administrator password, 12–72 characters. Must be set together with `ADMIN_EMAIL`. |
| `SMTP_HOST` | Backend contact-email service | Optional for API startup; required for contact submissions | SMTP server hostname. |
| `SMTP_PORT` | Backend contact-email service | Optional for API startup; required for contact submissions | Positive integer SMTP port. |
| `SMTP_SECURE` | Backend contact-email service | Optional; defaults to `false` | Set to `true` for implicit TLS, otherwise `false`. |
| `SMTP_USER` | Backend contact-email service | Optional for API startup; required for contact submissions | SMTP authentication username. |
| `SMTP_PASSWORD` | Backend contact-email service | Optional for API startup; required for contact submissions | SMTP authentication password. |
| `SMTP_FROM` | Backend contact-email service | Optional for API startup; required for contact submissions | Valid sender email address. |

The five SMTP values `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` must be configured together. `SMTP_SECURE` is optional and defaults to `false`. SMTP credentials and administrator credentials must stay private and must never use a `NEXT_PUBLIC_` prefix.

`NODE_ENV` and `PORT` have defaults, so they are not strictly required. `DATABASE_URL`, `DIRECT_URL`, and `FRONTEND_URL` are required for the backend to start. `NEXT_PUBLIC_API_URL` is required when the frontend makes API calls. In development, admin credentials may be omitted, but if either one is supplied both must be supplied. Production requires both.

Example local configuration:

```dotenv
NODE_ENV=development
PORT=5002
FRONTEND_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:5002

DATABASE_URL=postgresql://postgres:postgres@localhost:5432/aptixon?schema=public
DIRECT_URL=postgresql://postgres:postgres@localhost:5432/aptixon?schema=public
```

Optional Gmail SMTP configuration (uncomment and fill the private account values in the backend environment):

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
```

Use the dedicated Aptixon Gmail account for `SMTP_USER` and an authorized sender address for `SMTP_FROM`. Gmail app passwords require 2-Step Verification and may be restricted by account policy. The current Nodemailer implementation uses username/password authentication; it does not implement OAuth2. Never place these credentials in frontend or `NEXT_PUBLIC_` configuration.

Production additionally requires:

- Both administrator variables
- A 12–72 character administrator password
- An HTTPS `FRONTEND_URL`
- Private SMTP, database, and administrator credentials when those integrations are enabled

The backend validates its environment on startup in `backend/src/config/env.ts`. Prisma CLI configuration is in `prisma.config.ts`. No Redis, Supabase SDK, or other service-specific environment variables are currently read by the application.

## Milestone 2 local setup

```powershell
npm install
Copy-Item .env.example .env
docker compose up -d postgres
npx prisma migrate dev
npm run backend:dev
npm run dev
```

Open:

- Infotech: `http://localhost:3000/businesses/infotech`
- Quote form: `http://localhost:3000/businesses/infotech/request-a-quote`
- Login: `http://localhost:3000/login`
- Administrator Kanban: `http://localhost:3000/admin/kanban`

Verify the API:

```powershell
curl http://localhost:5002/api/v1/health
```

## Security behavior

Milestone 2 uses:

- bcrypt password hashing
- HTTP-only session cookies
- Session expiry
- Idle-session timeout
- Absolute session timeout
- Session revocation
- Role-based backend checks
- Login and API rate limiting
- Zod validation
- CORS origin restriction
- Helmet security headers
- Private administrator credentials

Frontend role checks improve navigation but backend authorization remains the security boundary.

## Milestone 2 completion status

Completed:

- Aptixon Infotech public page
- Infotech service sections
- Quote-request form
- Quote backend submission
- Database requirement records
- Unique requirement references
- Administrator login UI
- Session-based backend authentication
- Protected administrator Kanban route
- Five Kanban columns
- Task search and detail view
- Status updates
- Cancellation reasons
- Estimated completion dates
- Status-change history
- Venture workspace navigation
- PostgreSQL and Prisma compatibility with hosted Supabase databases
