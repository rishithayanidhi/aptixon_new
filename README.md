# Aptixon Unified Web Platform — Next.js starter

A responsive Next.js App Router implementation based on the supplied Aptixon homepage reference and Aptixon Unified Web Platform SRS v1.2 (11 Nov 2026).

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Open the frontend URL configured by `FRONTEND_URL`.

Start the API in a second terminal with `npm run backend:dev`. Configure
`FRONTEND_URL` and `NEXT_PUBLIC_API_URL` in `.env`; the backend requires
`DATABASE_URL` and `DIRECT_URL` as well. The frontend API URL is exposed to
the browser and must contain no credentials.

The contact form submits through the backend and sends enquiries by SMTP.
The Infotech quote form is currently a client-side UI; connect its `onSubmit`
callback to a backend before using it to receive quote requests.

Configure these private backend environment variables to enable contact email:
`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` (`true` for implicit TLS, otherwise
`false`), `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM` (a verified sender
address). Never expose SMTP credentials with a `NEXT_PUBLIC_` prefix.

Contact enquiries route to `infotech@aptixon.com` for Technology & Services
and to `administrator@aptixon.com` for Sports & Games and Eventra. Sports and
Eventra subjects are prefixed with `Sports Enquiry -` and `Event Enquiry -`,
respectively. General enquiries go to the administrator with the entered
subject unchanged.

## Routes

- `/` Corporate homepage
- `/about`, `/businesses`, `/projects`, `/careers`, `/contact` Separate public pages
- `/login`, `/register` Unified login and AEAR registration demo
- `/admin`, `/employee`, `/worker` Role-oriented portal demos

## Important implementation boundary

The public website pages and client-side interactions are implemented. Portal screens use sample data and simulated actions so you can test the navigation and workflows. This is **not yet a production authentication or data platform**.

Before production, connect:

- PostgreSQL data models and migrations
- Server-side authentication, Argon2/bcrypt password hashing, JWT/session cookies, CSRF protection and rate limiting
- SMS/OTP provider (MSG91/Twilio), transactional email provider for other flows
- Secure private object storage for KYC and receipt uploads
- Aadhaar verification and face-match providers
- RBAC middleware and audit logs
- Reimbursement two-tier approvals, attendance/timesheet APIs, payout batching
- Push notifications and service-worker offline read-only caching

Never use demo login or client-side role selection as an authorization boundary. Validate all permissions on the server. Do not store real Aadhaar numbers or documents in this demo.

## Production admin account

Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` as private environment variables on
the backend hosting service, alongside `DATABASE_URL` and `DIRECT_URL`. Both
admin variables are required when `NODE_ENV=production`; the password must be
12–72 characters. Never expose them with a `NEXT_PUBLIC_` prefix.

On backend startup, the configured account is created if it does not exist.
If it already exists as an active admin, its password is synchronized to
`ADMIN_PASSWORD`; existing sessions are revoked when that password changes.
The password is stored as a bcrypt hash in the database. If the account is
deleted, it is recreated the next time the backend starts.

## Performance notes

The public pages are mostly server-rendered; client components are limited to navigation and interactive forms. For production, use optimized local imagery, CDN caching, route-level loading states, database indexes, Redis, pagination, monitoring and load testing. The SRS targets FCP <= 2s on 4G, API p95 <= 500ms and 10,000 concurrent users; these targets require deployed infrastructure and testing.
