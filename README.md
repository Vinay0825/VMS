# Visitor Management System

**A full-stack, role-based application for managing visitors from registration to exit.**

Visitor Management System (VMS) helps facilities replace fragmented visitor logs and manual coordination with a structured workflow for approvals, entry verification, check-in, checkout, and reporting.

Built as a software engineering portfolio project, with a focus on practical workflows, access control, and operational visibility.

## The problem

At a busy reception desk, security needs to know **who is expected, who approved the visit, and who is currently inside**. Hosts need a straightforward way to approve visitors, while administrators need searchable records and reporting.

VMS brings those steps together in one application.

## How it works

```text
Security registers a visitor
            |
            v
     Host reviews request
         /       \
      Denied    Approved
                  |
                  v
      Visitor receives a reference code
                  |
                  v
     Security finds and previews visit
                  |
                  v
        Confirm check-in
                  |
                  v
          Record checkout
                  |
                  v
        History and reports
```

**No QR scanner required.** Security can look up an approved visitor by their details or reference code and confirm entry from the dashboard.

## Features

| Area | Capabilities |
| --- | --- |
| **Visitor workflow** | Register visitors, track approval status, manage entry and exit timestamps |
| **Host approvals** | Email-based approval and denial flow |
| **Security dashboard** | Find eligible visitors, preview details, confirm check-in and checkout, view recent activity |
| **Administration** | Manage hosts, inspect visitor records, review activity and export reports to CSV |
| **Real-time updates** | Server-Sent Events (SSE) for visitor status changes |
| **Access control** | JWT authentication and role-based route authorization |
| **Auditability** | Persistent audit records for visitor operations |

## Application preview

Screenshots will be added from the running application. Real screenshots are preferred over mockups so the repository reflects the actual product.

## Engineering highlights

### Reference-code check-in
Approved visits receive a human-readable reference code. The security workflow separates **finding and previewing a visitor** from **confirming entry**, reducing accidental check-ins.

### Live operational updates
The backend exposes an authenticated SSE stream for visitor events. The security interface uses this stream to keep visitor information current without requiring a full page refresh.

### Role-based permissions
The API uses JWT authentication and role middleware to distinguish administrative actions from security operations. Approval and denial use dedicated host-facing links.

### Visitor records and reporting
MongoDB/Mongoose stores visitor records and timestamps. Administrators can inspect visit history and export CSV reports.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, React Router, Axios |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens (JWT), bcrypt |
| Notifications | Nodemailer / SMTP |
| Live updates | Server-Sent Events (SSE) |
| Testing | Jest, React Testing Library |

## Architecture

```text
React + Vite frontend
  |-- Admin dashboard
  |-- Security dashboard
  |-- Authentication and visitor forms
  |
  | REST requests + authenticated SSE
  v
Express API
  |-- Auth and role middleware
  |-- Visitor / host / admin routes
  |-- Controllers and audit logging
  |-- Email notifications (SMTP)
  |
  v
MongoDB (Mongoose models)
```

The project is organized into `client/` and `server/`. For more implementation details, see [ARCHITECTURE.md](ARCHITECTURE.md).

## Run locally

### Requirements

- Node.js and npm
- A local MongoDB instance or MongoDB Atlas database
- SMTP credentials if you want to test email notifications

**1. Start the backend**

```bash
cd server
npm install
npm run dev
```

Create `server/.env` before starting. Configure the environment variables used by your local installation:

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign authentication tokens |
| `PORT` | API port (typically `5000`) |
| `BASE_URL` | Backend base URL for generated links |
| `FRONTEND_URL` | Frontend origin for CORS and redirects |
| `EMAIL_USER` | SMTP sender account |
| `EMAIL_PASS` | SMTP credential |

Do not commit your `.env` files or real credentials.

**2. Start the frontend** in a separate terminal:

```bash
cd client
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`). Configure `VITE_API_BASE_URL` if your frontend needs an explicit API URL.

**3. Build and test**

```bash
cd client
npm run build
npm test
```

Backend tests use Jest; run `npx jest` from `server/`.

Application accounts and database records must be provisioned for the local environment. Do not use real visitor data when demonstrating the project.

## API examples

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Authenticate a user |
| `POST` | `/api/visitors` | Register a visitor |
| `POST` | `/api/visitors/approve/:token` | Approve a visit |
| `POST` | `/api/visitors/deny/:token` | Deny a visit |
| `GET` | `/api/visitors/eligible` | List eligible visitors |
| `GET` | `/api/visitors/search?q=...` | Search visitor records |
| `GET` | `/api/visitors/verify-by-reference/:refCode` | Look up a reference code |
| `POST` | `/api/visitors/checkin` | Confirm check-in |
| `POST` | `/api/visitors/checkout` | Record checkout |
| `GET` | `/api/visitors/report` | Admin visitor reporting |

Endpoints have different authorization requirements; consult the route middleware in `server/routes/` for the source of truth.

## Verification and scope

The release handoff reported **45 passing frontend tests**, **20 passing backend tests**, and a successful frontend production build. These are reported local results, not a claim of independently verified deployment or complete test coverage.

This is a **portfolio application**, not a certified physical-access security product. Production deployment would require additional operational hardening, monitoring, configuration review, and end-to-end verification. Email notifications depend on SMTP configuration.

## Project evolution

The first iteration used QR-based passes. The current design uses **reference codes and manual confirmation** to make check-in possible without a camera or scanner. Historical data may still contain legacy fields.

## Author

Developed by [Vinay](https://github.com/Vinay0825).

## License

ISC
