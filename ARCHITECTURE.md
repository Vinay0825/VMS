# VMS Architecture

## System Architecture

The Visitor Management System (VMS) is a full-stack application with a REST API backend and React frontend.

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENT APPLICATIONS                            │
├─────────────────────────────────────────────────────────────────────┤
│  Host (via email)    Guard Station    Admin Dashboard               │
│        │                 │                  │                      │
│        ▼                 ▼                  │                      │
│  ┌─────────────┐   ┌─────────────┐          │                      │
│  │  Browser    │   │  Scanner    │          │                      │
│  │  (Approval) │   │  (QR Scan)  │          │                      │
│  └──────┬──────┘   └──────┬──────┘          │                      │
└─────────┼─────────────────┼─────────────────┼──────────────────────┘
          │                 │                 │
          ▼                 ▼                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       React Frontend                                  │
│  PORT: 5173 (dev) / 5173 (prod)                                       │
├─────────────────────────────────────────────────────────────────────┤
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │  Routes:                                                       │  │
│  │  ├── /login        → Authentication                           │  │
│  │  ├── /dashboard    → Security guard interface                 │  │
│  │  └── /admin        → Admin dashboard                          │  │
│  └───────────────────────────────────────────────────────────────┘  │
├─────────────────────────────────────────────────────────────────────┤
│                       API Gateway                                     │
│  All requests proxied to backend with JWT authorization            │
├─────────────────────────────────────────────────────────────────────┤
│                       Express Server                                 │
│  PORT: 5000 (default)                                               │
├─────────────────────────────────────────────────────────────────────┤
│                    Middleware Layer                                 │
│  ┌───────────────┐  ┌───────────────┐                               │
│  │     auth      │  │      role     │                               │
│  │  JWT verify   │  │  RBAC check   │                               │
│  └───────┬───────┘  └───────┬───────┘                               │
└──────────┼───────────────────┼─────────────────────────────────────┘
           │                   │
           ▼                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                  Controller Layer                                   │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │  visitorController.js                                         │  │
│  │  ├── createVisitor         → Create + Email                 │  │
│  │  ├── approveVisitor        → GET approval page              │  │
│  │  ├── confirmApprove        → POST approval + QR             │  │
│  │  ├── denyVisitor           → GET denial page                │  │
│  │  ├── confirmDeny           → POST denial                    │  │
│  │  ├── verifyAndCheckin      → QR verify + entry              │  │
│  │  ├── checkOut              → exit time                      │  │
│  │  └── resendPass            → recovery email                 │  │
│  └───────────────────────────────────────────────────────────────┘  │
├─────────────────────────────────────────────────────────────────────┤
│                       Models Layer                                  │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │  Visitor.js                                                   │  │
│  │  ├── name, phone, email, purpose                               │  │
│  │  ├── hostName, hostEmail                                       │  │
│  │  ├── status: pending/approved/denied                           │  │
│  │  ├── passCode (unique)                                         │  │
│  │  ├── qrCode                                                  │  │
│  │  ├── entryTime, exitTime                                       │  │
│  │  ├── passCodeGenerationFailed, passCodeEmailedFailed         │  │
│  │  └── timestamps                                                │  │
│  │                                                               │  │
│  │  User.js                                                      │  │
│  │  ├── fullName, email, password                                 │  │
│  │  └── role: admin/security                                        │  │
│  └───────────────────────────────────────────────────────────────┘  │
├─────────────────────────────────────────────────────────────────────┤
│                External Services                                    │
│  ┌─────────────────┐  ┌─────────────────────────────────────┐      │
│  │   MongoDB Atlas │  │        Gmail SMTP (Nodemailer)      │      │
│  │  Document Store │  │  Email delivery for notifications   │      │
│  └─────────────────┘  └─────────────────────────────────────┘      │
└─────────────────────────────────────────────────────────────────────┘
```

## Key Design Decisions

### 1. Two-Step Approval Process
- GET endpoint displays confirmation page (read-only)
- POST endpoint performs the actual state change
- **Purpose:** Prevents accidental state modifications from link clicks

### 2. Separate Approval from Physical Entry
- Approval grants virtual access
- Check-in records physical presence
- **Purpose:** Separation of concerns, audit trail capability

### 3. Minimal QR Payload
- Contains only: passCode, visitorId, timestamp
- No PII (name, email, purpose) exposed
- **Purpose:** Privacy protection, minimal data exposure

### 4. Cryptographically Secure PassCodes
- 128-bit random tokens via `crypto.randomBytes(16)`
- 32 hex characters
- **Purpose:** Resistance to guessing/brute-force attacks

### 5. Atomic Database Operations
- `findOneAndUpdate` with status filters
- Prevents race conditions on concurrent requests
- **Purpose:** Data integrity under load

### 6. Authenticated Check-in/Check-out
- Security guard authentication required
- Role-based access control
- **Purpose:** Prevent unauthorized access control operations

### 7. Recovery Flags
- `passCodeGenerationFailed`, `passCodeEmailedFailed`
- Allows admin override/recovery
- **Purpose:** Handle partial failure scenarios gracefully

## Data Flow Diagrams

### Visitor Creation Flow
```
Client → POST /api/visitors → createVisitor() → 
  1. Validate input
  2. Create Visitor (status: pending)
  3. Generate JWT token
  4. Send email to host
  5. Return 201 response
```

### Approval Flow
```
Host → GET /approve/:token → approveVisitor() → 
  1. Verify JWT
  2. Show confirmation page

Host → POST /approve/:token → confirmApprove() →
  1. Verify JWT
  2. findOneAndUpdate (pending → approved)
  3. Generate passCode
  4. Generate QR code
  5. Email QR to visitor
  6. Return 200
```

### Check-in Flow
```
Guard → POST /verify-checkin → verifyAndCheckin() →
  1. Parse QR payload
  2. findOne({_id, passCode, status: approved})
  3. Check entryTime not set
  4. findOneAndUpdate({status: approved, entryTime: {$exists: false}}, {$set: entryTime})
  5. Return 200 with entryTime
```

### Check-out Flow
```
Guard → POST /checkout → checkOut() →
  1. Check visitorId provided
  2. findOneAndUpdate({entryTime: {$exists: true}, exitTime: {$exists: false}}, {$set: exitTime})
  3. Return 200 with exitTime
  4. If failed: Return specific error (not checked in / already checked out)
```

## Architecture Evolution

### Current State (After M1-M4 Complete)
- Backend: Full REST API implemented and tested
- Frontend: Empty `client/` directory, awaiting M5 implementation
- Database: MongoDB Atlas connected, schemas defined

### Future State (After M5-M9 Complete)
- Backend: Production-ready API with deployment config
- Frontend: Full React application with authentication and role-based views
- Deployment: Docker containers, production environment

## Bug Fix Updates (December 2026)

### Issue 1: Expected Arrivals Tab - Blank Screen
**Root Cause:** Missing loading/error/empty state handling in `ExpectedArrivals.jsx`
**Fix Applied:**
- Added proper state handling with early returns
- Loading: Shows "Loading expected arrivals..."
- Error: Shows error message and retry capability
- Empty: Shows "No expected arrivals"
- Table: Renders arrivals with proper formatting

### Issue 2: No-QR Check-in Option Missing
**Root Cause:** QRScanner component only supported QR scanning
**Fix Applied:**
- Added search mode toggle (QR Scan / Search by Name/Email)
- Search uses `GET /api/visitors/search?q=xxx`
- Results show visitor preview with host, purpose, status, referenceCode
- Never exposes `passCode` or raw approval tokens
- Explicit "Confirm Check-in" action

### Issue 3: Admin Overview Stats Reset to Zero on Error
**Root Cause:** Error handler reset stats to `{total:0, active:0, pending:0}`
**Fix Applied:**
- Changed error handling to preserve previous stats
- Added "Retry" button in error banner
- Shows "Failed to load overview statistics. Please try again."

### Issue 4: Admin Audit Logs Not Returning Data
**Root Cause:** `/api/admin/audit-logs` route missing in `server/routes/admin.js`
**Fix Applied:**
- Added Mongo-backed audit endpoint with pagination
- Removed hardcoded "in-memory warning"
- Handles empty vs failed API separately

### Issue 5: Duplicate "Trusted Hosts" Heading
**Root Cause:** Heading rendered in both AdminDashboard and AdminHosts components
**Fix Applied:**
- Removed duplicate `<h2>` from AdminHosts.jsx
- Heading now only in AdminDashboard's renderHosts()

### Files Changed for Bug Fixes:
- `client/src/components/ExpectedArrivals.jsx`
- `client/src/components/QRScanner.jsx`
- `client/src/pages/AdminDashboard.jsx`
- `client/src/components/admin/AdminHosts.jsx`
- `server/routes/admin.js` (added `/audit-logs`)
- `server/routes/visitor.js` (added visitType/scheduledArrival to search)
- `server/controllers/visitorController.js` (enhanced checkIn for scheduled visits)
- `server/controllers/scheduledVisitController.js`

## Component Interfaces

### API Endpoints (Implemented)

| Method | Endpoint | Purpose | Auth | Role |
|--------|----------|---------|------|------|
| POST | /api/visitors | Create visitor | Required | security |
| GET | /api/visitors/approve/:token | Show approval page | None | - |
| POST | /api/visitors/approve/:token | Approve visitor | None | - |
| GET | /api/visitors/deny/:token | Show denial page | None | - |
| POST | /api/visitors/deny/:token | Deny visitor | None | - |
| POST | /api/visitors/verify-checkin | Check-in visitor | Required | security |
| POST | /api/visitors/checkout | Check-out visitor | Required | security |
| POST | /api/visitors/resend-pass | Resend QR pass | Required | security |

### Data Models

**Visitor Schema:**
```javascript
{
  name: String (required),
  phone: String (required),
  email: String (required),
  purpose: String (required),
  hostName: String (required),
  hostEmail: String (required),
  status: Enum ['pending', 'approved', 'denied'],
  qrCode: String,
  passCode: String (unique),
  entryTime: Date,
  exitTime: Date,
  passCodeGenerationFailed: Boolean,
  passCodeEmailedFailed: Boolean,
  createdBy: ObjectId (ref: User),
  timestamps: { createdAt, updatedAt }
}
```

**User Schema:**
```javascript
{
  fullName: String (required),
  email: String (unique, required),
  password: String (required, bcrypt hashed),
  role: Enum ['admin', 'security'],
  timestamps: { createdAt, updatedAt }
}
```