# Visitor Management System (VMS)

A role-based visitor management web application that streamlines visitor registration, host approvals, security check-in/check-out, and visitor records.

## Overview

VMS is a full-stack application for facility access control. It enables:
- **Visitor Registration**: Hosts can create visit requests for guests
- **Host Approval Workflow**: Visitors must be approved by their host before gaining access
- **Security Operations**: Security staff manage check-in/out using reference codes
- **Real-time Updates**: SSE-based dashboard updates for live visitor status

## Key Features

### Admin Features
- Create and manage trusted hosts
- User role management (admin/security)
- Visitor report generation with CSV export
- Audit log tracking

### Host Features
- Register visitors in advance
- Receive email notifications requiring approval
- Track visitor status

### Security Features
- Reference-code based check-in (no QR scanning)
- Manual check-in for walk-in visitors
- Real-time visitor status tracking
- Check-in/check-out operations
- Live dashboard with recent activity

## Technology Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite, Tailwind CSS |
| Backend | Node.js, Express 5, Mongoose |
| Database | MongoDB (Atlas or local) |
| Auth | JWT tokens, role-based middleware |
| Email | Nodemailer (SMTP) |
| Real-time | Server-Sent Events (SSE) |
| Testing | Jest, React Testing Library |

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (client/)                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ LoginPage   │  │ Dashboard   │  │ AdminDashboard      │  │
│  │ (auth)      │  │ (security)  │  │ (admin functions)   │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└────────────────────────────┬────────────────────────────────┘
                             │ /api (proxied in dev)
┌────────────────────────────┴────────────────────────────────┐
│                     Backend (server/)                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │  Routes     │──│ Controllers │──│     Models          │  │
│  │  (REST API) │  │ (business)  │  │  (Mongoose)         │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
│                             │                                  │
│  ┌─────────────┐              │  ┌─────────────────────────┐  │
│  │    SSE      │◄─────────────┼──│    Event Streamer       │  │
│  │  (realtime) │              │  │   (visitor events)      │  │
│  └─────────────┘              │  └─────────────────────────┘  │
│                             │                                  │
│  ┌─────────────┐                                             │
│  │   MongoDB   │──────────────────────────────────────────────┘
│  │   Database  │
│  └─────────────┘                                              │
└──────────────────────────────────────────────────────────────────┘
```

## Local Setup

### Prerequisites
- Node.js 18+
- MongoDB (local `mongod` or Atlas connection string)
- Gmail account (for email notifications)

### Backend Setup

```bash
cd server
npm install

# Copy environment template and configure
cp .env.example .env
# Edit .env with your configuration

# Development (with hot reload)
npm run dev

# Run tests
npm test

# Production
node index.js
```

### Frontend Setup

```bash
cd client
npm install
npm run dev  # Runs on http://localhost:5173

# Build for production
npm run build
```

## Environment Variables

### Backend (.env)
```bash
JWT_SECRET=your_jwt_secret_key          # Required: JWT signing secret
BASE_URL=http://localhost:5000          # Backend base URL
MONGODB_URI=mongodb://127.0.0.1:27018/vms  # MongoDB connection string
EMAIL_USER=your_email@gmail.com         # Gmail address
EMAIL_PASS=your_gmail_app_password      # Gmail app password
PORT=5000                               # Server port
```

### Frontend (.env)
```bash
VITE_API_BASE_URL=http://localhost:5000/api
```

## API Endpoints

| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| POST | /api/visitors | Create visitor request | Security/Admin |
| GET | /api/visitors/approve/:token | Show approval page | None |
| POST | /api/visitors/approve/:token | Approve visitor | None |
| GET | /api/visitors/deny/:token | Show denial page | None |
| POST | /api/visitors/deny/:token | Deny visitor | None |
| POST | /api/visitors/checkin | Check-in visitor | Security/Admin |
| POST | /api/visitors/checkout | Check-out visitor | Security/Admin |
| GET | /api/visitors/verify-by-reference/:refCode | Verify by reference code | Security/Admin |
| GET | /api/visitors/report?format=csv | Export visitor report | Admin only |
| GET | /api/visitors/report | Get report data | Admin only |
| GET | /api/visitors/search?q=... | Search visitors | Security/Admin |
| POST | /api/auth/login | User authentication | None |

## Test Coverage

- **Backend**: 26 tests (in-memory MongoDB)
- **Frontend**: 45 tests passing
- **Run tests**: `npm test` in `/client` directory
- Tests use mocks, no real database required

## User Roles

| Role | Permissions |
|------|-------------|
| Admin | Create hosts, manage users, view reports, manage visitors |
| Security | Check-in/out, verify visitors, view audit logs |
| Host | Register visitors, receive approval requests |

## Data Model Highlights

### Visitor
- `status`: pending → approved → checked-in → checked-out
- `referenceCode`: Human-readable check-in code (e.g., "A1B2C3D4")
- `passCode`: Legacy, retained for backward compatibility
- `hostId`, `hostName`, `hostEmail`: Host reference
- `entryTime`, `exitTime`: Check-in timestamps

### User
- Role-based authentication: `admin` or `security`

### Host
- `isActive`: Enable/disable registration access

## Known Limitations

- Email delivery depends on valid SMTP configuration
- Reference codes are case-insensitive
- Historical visitor records retain all fields including legacy `qrCode`/`passCode`
- SSE connections require authentication token

## Development History

Originally built with QR code scanning, migrated to reference-code workflow for:
- Device-independent check-in
- Simpler visitor experience
- Reduced hardware dependencies

## License

ISC