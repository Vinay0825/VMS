# Visitor Management System

A web application for managing visitor registration, host approvals, check-ins, and check-outs in one place.

VMS replaces scattered visitor logs and manual coordination with a clear workflow for reception staff, hosts, and administrators.

## Overview

When a visitor arrives, security can register the visit and send it for host approval. Once approved, the visitor can be identified using a reference code or their details, checked in, and later checked out. Visitor activity is recorded for tracking and reporting.

## Features

- **Visitor registration** — Record visitor details, purpose of visit, and assigned host.
- **Host approval** — Approve or deny visit requests through email-based links.
- **Security check-in and checkout** — Search approved visitors, review their details, and confirm entry or exit without a QR scanner.
- **Live visitor updates** — Server-Sent Events (SSE) keep the security dashboard updated as visitor statuses change.
- **Admin dashboard** — Manage hosts, view visitor records and activity, and export CSV reports.
- **Access control** — JWT authentication and role-based permissions for administrative and security operations.
- **Audit history** — Record important visitor actions for later review.

## Workflow

```text
Visitor registration
        ↓
Host approval / denial
        ↓
Approved visitor
        ↓
Security lookup & confirmation
        ↓
Check-in → Check-out
        ↓
Visitor records & reports
```

## Tech Stack

**Frontend:** React, Vite, Tailwind CSS, React Router

**Backend:** Node.js, Express

**Database:** MongoDB, Mongoose

**Other:** JWT, Nodemailer, Server-Sent Events (SSE), Jest

## Getting Started

You'll need Node.js, MongoDB, and SMTP credentials to use email notifications.

**Backend**

```bash
cd server
npm install
npm run dev
```

Create a `server/.env` file with the required configuration, including `MONGODB_URI`, `JWT_SECRET`, `PORT`, `BASE_URL`, `FRONTEND_URL`, `EMAIL_USER`, and `EMAIL_PASS`. Keep credentials out of version control.

**Frontend** (in a separate terminal)

```bash
cd client
npm install
npm run dev
```

The frontend typically runs at `http://localhost:5173`. Configure `VITE_API_BASE_URL` if needed.

## Author

[Vinay](https://github.com/Vinay0825)
