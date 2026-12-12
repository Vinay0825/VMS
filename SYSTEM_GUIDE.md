# VMS System Guide

## Overview
The Visitor Management System (VMS) is a full-stack application for secure facility access control. The backend handles visitor registration, approval via email, and physical check-in/check-out via QR codes. The React frontend provides user interfaces for security guards and administrators.

## Project Structure

```
VMS/
├── client/              # React frontend (M5+)
│   ├── index.html
│   ├── vite.config.js
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   └── AdminDashboard.jsx
│   │   ├── components/
│   │   │   ├── VisitorForm.jsx
│   │   │   ├── QRScanner.jsx
│   │   │   └── CheckOutForm.jsx
│   │   └── __tests__/
├── server/              # Express backend (M1-M4)
│   ├── index.js
│   ├── package.json
│   ├── controllers/
│   │   └── visitorController.js
│   ├── middleware/
│   │   ├── auth.js
│   │   └── role.js
│   ├── models/
│   │   ├── Visitor.js
│   │   └── User.js
│   ├── routes/
│   │   └── visitor.js
│   ├── utils/
│   │   └── emailService.js
│   └── controllers/
│       └── visitorController.test.js
├── PLAN.md              # Development milestones
├── PROGRESS.md          # Current status
├── ARCHITECTURE.md      # System design
└── README.md            # Project documentation
```

## Key Concepts

### Visitor Lifecycle
```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Created    │     │  Approved   │     │  Checked In │     │Checked Out  │
│  (pending)  │────▶│  (approved) │────▶│  (entryTime)│────▶│ (exitTime)  │
└─────────────┘     └─────┬───────┘     └─────────────┘     └─────────────┘
                          │
                    (QR pass generated)
                          ▼
                   ┌─────────────┐
                   │  Emailed    │
                   │  to visitor │
                   └─────────────┘
```

### Pass Types
- **Virtual Pass**: Generated after host approval, delivered via email
- **Physical Pass**: Verified at check-in to record actual entry

## Endpoint Reference

### Visitor Creation
```
POST /api/visitors
Headers: Authorization: Bearer <token>
Body: { name, phone, email, purpose, hostName, hostEmail }
→ Creates pending visitor, emails host for approval
→ Returns: { message, visitor: { id, name, email, status, createdAt } }
```

### Approval Flow
```
GET /api/visitors/approve/:token    → Confirmation page (read-only)
POST /api/visitors/approve/:token   → Approve (pending→approved) + generate pass
GET /api/visitors/deny/:token       → Denial page (read-only)
POST /api/visitors/deny/:token      → Deny (pending→denied)
```

### Check-in/Check-out (Guard Operations)
```
POST /api/visitors/verify-checkin
Headers: Authorization: Bearer <security_token>
Body: { qrData: "base64_qr_data" }
→ Validates QR, records entryTime
→ Returns: { message, visitor: { id, name, status, entryTime } }

POST /api/visitors/checkout
Headers: Authorization: Bearer <security_token>
Body: { visitorId: "123..." }
→ Records exitTime
→ Returns: { message, visitor: { id, name, status, entryTime, exitTime } }

POST /api/visitors/resend-pass
Headers: Authorization: Bearer <security_token>
Body: { visitorId: "123..." }
→ Regenerates QR, emails to registered address
→ Returns: { message }
```

## QR Payload Structure

### Format
```json
{
  "k": "<32-char passCode>",   // Secret key (never exposed)
  "v": "<MongoDB ObjectId>",    // Visitor ID for lookup
  "ts": <unix-timestamp>        // Creation timestamp
}
```

### Example
```
{"k":"a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4","v":"507f1f77bcf86cd799439011","ts":1732500000000}
```

## Security Features

### 1. Two-Step Approval
- GET shows confirmation (safe to share)
- POST actually changes state
- **Prevents accidental approvals**

### 2. Role-Based Access Control
- `security` role: create visitors, check-in, check-out
- `admin` role: full access
- **Prevents unauthorized operations**

### 3. PassCode Protection
- Never returned in responses
- Never logged
- Cryptographically random
- **Prevents credential leakage**

### 4. Atomic Updates
```javascript
// Check-in: Only update if approved AND not already checked in
findOneAndUpdate(
  { _id, passCode, status: "approved", entryTime: { $exists: false } },
  { $set: { entryTime: new Date() } }
)

// Check-out: Only update if checked in AND not already checked out
findOneAndUpdate(
  { _id, entryTime: { $exists: true }, exitTime: { $exists: false } },
  { $set: { exitTime: new Date() } }
)
```

### 5. XSS Prevention
- HTML escape in all email templates
- Email content uses `escapeHtml()` function
- **Prevents HTML injection attacks**

## Engineering Decisions

### Why Separate Approval from Check-in?
1. **Different actors**: Host approves, security guards verify entry
2. **Audit trail**: Record timestamp of physical entry
3. **Business requirement**: Approval ≠ entry permission

### Why Minimal QR Payload?
1. **Privacy**: No PII exposed to anyone scanning
2. **Size**: Smaller QR = better scan reliability
3. **Security**: PassCode can be revoked independently

### Why Recovery Flags Instead of Admin Password?
1. **User experience**: Guard can request resend without knowing the visitor's credentials
2. **Audit trail**: Shows what failed and when
3. **Operational**: Clear indication for support team

## Common Error Messages

| Code | Message | Meaning |
|------|---------|---------|
| 400 | Invalid or expired pass | Wrong/denied/not-approved |
| 400 | Visitor already checked in | Duplicate check-in |
| 400 | Not checked in | Checkout before entry |
| 400 | Visitor already checked out | Repeated checkout |
| 400 | Visitor not found or already processed | Re-approval attempt |
| 500 | Approved but QR generation failed | Contact administrator |
| 500 | Approved but email delivery failed | PassCode stored, contact admin |

## Testing

### Running Tests

**Backend:**
```bash
cd server
npm test
```

**Frontend:**
```bash
cd client
npm test
```

### Test Coverage
- **Milestone 1**: 8 tests (registration, validation, XSS, token)
- **Milestone 2**: 9 tests (approval, denial, expiry, replay)
- **Milestone 3**: 9 tests (QR generation, payloads, failures)
- **Milestone 4**: 10 tests (check-in/out, edge cases)
- **Total Backend**: 36 tests passing

### Test Architecture
- In-memory mock storage (no real database)
- Mock email service (no real SMTP)
- Mock QR generation (no real QR library)

## Frontend Development (M5+)

### Stack
- React 18 + Vite
- React Router v6
- Custom CSS design system in `client/index.css` (no Tailwind build step)
- Axios for API calls
- React Testing Library for tests

### Authentication Flow
```
1. User enters credentials on /login
2. POST to /api/auth/login (backend)
3. Receive JWT token
4. Store in localStorage/sessionStorage
5. Include in all API Authorization headers
6. Role-based routing: /dashboard (security) or /admin (admin)
```

## Frontend Design System (M10)

### Why hand-written CSS?
The React components were written with Tailwind-style class names (`bg-white`, `p-6`, `flex`), but the project has **no Tailwind build** configured. Those classes therefore produced no styles, which is why the UI looked unstyled. Since adding a dependency required approval, `client/index.css` now implements the design system by hand: it defines the tokens, the component classes and the utility classes the components actually use.

### Layers in `client/index.css`
1. **Tokens** (`:root`) - brand blues, status colors, slate neutrals, spacing scale, radii and elevation shadows. Every color/space value used elsewhere comes from here.
2. **Base** - reset, typography defaults, body colors.
3. **Components** - reusable classes:
   - `.btn` + `.btn-primary` / `.btn-secondary` / `.btn-danger`
   - `.card` + `.card-header` / `.card-body` / `.card-footer`
   - `.alert` + `.alert-success` / `.alert-error`
   - `.form-group` / `.form-label` / `.form-input` / `.form-select`
   - `.table`, `.container`
4. **Utilities** - a small set matching the class names already used in JSX (`flex`, `grid`, `gap-*`, `p-*`, `mb-*`, `text-*`, `bg-*`, `rounded-*`, `shadow-*`, `hover:*`, `focus:*`, responsive `md:*`).
5. **Responsive rules** - `@media (max-width: 768px)` collapses spacing, container padding and the admin sidebar width.

### How the screens use it
- `LoginPage.jsx` - centered card: `.card`, `.form-input`, `.btn-primary`, error `.alert-error`, spinner while submitting.
- `Dashboard.jsx` - blue top bar, tab navigation (Register / Check-in / Check-out), success banner after a check-in.
- `AdminDashboard.jsx` - sidebar + content with tables, filters and stat cards.
- `App.jsx` - `ProtectedRoute` shows a loading spinner or redirects by role.

### How to customize
- Change a brand color once in `:root` (e.g. `--vms-blue-600`) and every button, link and tab follows.
- Compose screens from the component classes instead of one-off inline styles.
- Add new utilities only when a component actually needs them.

### Verified in a real browser (in-app Chromium)
- Login page, guard dashboard (tab switch to Check-in) and admin dashboard render with **0 console errors**.
- Login form submitted to the real backend and displayed the server's "Invalid credentials" alert.
- Lighthouse on Dashboard: accessibility 0.84, best-practices 1.0, SEO 0.6. The flagged contrast, missing file-input label and missing `main` landmark were fixed afterwards.
- Not verified: mobile/tablet widths (the available browser tools cannot resize the viewport), and no Playwright E2E/visual-regression suite exists yet.

## Deployment Considerations

### Environment Variables
```
JWT_SECRET=<strong_secret>
BASE_URL=https://your-domain.com
MONGODB_URI=<mongodb_atlas_connection>
EMAIL_USER=<gmail_user>
EMAIL_PASS=<gmail_app_password>
VITE_API_BASE_URL=<frontend_api_url>
```

### Security Checklist
- [ ] Change default JWT_SECRET
- [ ] Configure BASE_URL for production
- [ ] Use environment variables for email credentials
- [ ] HTTPS required for QR checks
- [ ] Rate limiting for check-in endpoint

## Troubleshooting

### QR Scan Fails with "Invalid or expired pass"
- Check visitor status in database (must be "approved")
- Verify passCode matches the one in database
- Check if visitor already checked in (entryTime exists)

### Check-out Fails
- Verify visitor has entryTime (was checked in)
- Check exitTime doesn't already exist
- Ensure visitorId is correct format

### Pass Not Received
- Check spam folder
- Verify email address in database
- Use resend-pass endpoint (security guard only)

## Version History

- **v1.0.0** - Backend complete (M1-M4), 26 tests passing (in-memory mocks)
  - Full REST API with all planned endpoints
  - Authentication and authorization implemented
  - QR code generation and check-in/out flow complete
- **v1.0.1** - Frontend foundation (M5) implemented
  - React 18 + Vite development environment
  - Login page with JWT authentication
  - Role-based navigation configured
  - AuthContext for global state management
  - Production build successful
- **v1.0.2** - Security guard workflow (M6) implemented
  - Visitor registration form with validation
  - QR scanner component with file upload support
  - Check-in verification with QR validation
  - Check-out with duration calculation
  - Resend pass functionality
  - Tab-based navigation for all operations
- **v1.0.3** - Frontend redesign & design system (M10)
  - Hand-written design system in `client/index.css` (tokens, components, utilities)
  - Redesigned login page and guard dashboard shell
  - Accessibility fixes from Lighthouse
  - 56 frontend tests passing
  - Added Hosts tab in AdminDashboard
- **v1.0.4** - Trusted Host Directory & Visitor Registration Hardening (M11)
  - Host model with isActive field, email immutability
  - Admin CRUD endpoints for hosts
  - Active host validation for visitor creation
  - Host identity protection (backend loads from trusted record)
  - 20 backend tests passing, all 56 frontend tests passing
- **v1.0.3** - Frontend redesign & design system (M10)
  - Hand-written design system in `client/index.css` (tokens, components, utilities) - no new dependencies
  - Redesigned login page and guard dashboard shell
  - Accessibility fixes from Lighthouse (contrast, labels, landmarks, meta description)
  - 56/56 frontend tests pass; production build succeeds
  - Added Hosts tab in AdminDashboard
  - VisitorForm now uses host dropdown from /api/admin/hosts/active

- **v1.0.4** - Trusted Host Directory & Visitor Registration Hardening (M11)
  - Host model created (`server/models/Host.js`) with fullName, email, department, phone, isActive, createdBy
  - Admin CRUD endpoints for hosts with email immutability validation
  - Active host lookup endpoint `GET /api/admin/hosts/active` (security+admin read-only)
  - Visitor creation validates hostId against active Host records
  - Backend loads hostName/hostEmail from trusted Host record (ignores submitted values)
  - Deactivation (not deletion) for inactive hosts to preserve historical references
  - Audit logging for host management operations
  - Host email immutability enforced (update rejects email field)
  - Duplicate email detection on host creation
  - 20 backend tests pass (in-memory mocks)

## Admin API Endpoints (M7)

### Admin Dashboard Routes
```
GET /api/visitors               → List all visitors (admin only)
GET /api/visitors/:id           → Get visitor details (admin only)
GET /api/visitors/report?format=csv → Download CSV report (admin only)
GET /api/admin/audit-logs       → Get audit logs (admin only)
GET /api/admin/users            → List all users (admin only)
GET /api/admin/users/:id        → Get user details (admin only)
PATCH /api/admin/users/:id/role → Update user role (admin only)
DELETE /api/admin/users/:id     → Delete user (admin only)
```

### Admin Dashboard Frontend Routes
```
/admin                    → AdminDashboard main page
/admin?tab=visitors       → Visitor management
/admin?tab=users          → User management
/admin?tab=audit          → Audit logs
/admin?tab=reports        → Visit reports
```

## Admin Dashboard Features (M7)

### Overview Tab
- Quick stats: Total visitors, Today's check-ins, Pending approvals

### Visitors Tab
- Filter by status (pending/approved/denied/checked-in)
- Filter by date range
- Filter by host name
- View visitor details in table
- Resend pass button for each visitor
- CSV export functionality

### Users Tab
- View all users with roles
- Update user role (admin ↔ security)
- Delete users
- Role assignment dropdown

### Audit Logs Tab
- Timestamp, user, action, details
- Filterable by action type
- Admin action tracking

### Reports Tab
- Date range filters
- Summary statistics
- CSV download

## Admin API Endpoints (M7)

### Admin Dashboard Routes
```
GET /api/visitors               → List all visitors (admin only)
GET /api/visitors/:id           → Get visitor details (admin only)
GET /api/visitors/report?format=csv → Download CSV report (admin only)
GET /api/admin/audit-logs       → Get audit logs (admin only)
GET /api/admin/users            → List all users (admin only)
GET /api/admin/users/:id        → Get user details (admin only)
PATCH /api/admin/users/:id/role → Update user role (admin only)
DELETE /api/admin/users/:id     → Delete user (admin only)
```

### Admin Dashboard Frontend Routes
```
/admin                    → AdminDashboard main page
/admin?tab=visitors       → Visitor management
/admin?tab=users          → User management
/admin?tab=audit          → Audit logs
/admin?tab=reports        → Visit reports
```


## Bug Fix Updates (December 2026)

### Bug 1: Security Expected Tab - Blank Screen Fixed
**Issue:** Expected Arrivals page returned blank screen or crashed
**Fix:** 
- Added proper loading/error/empty state handling in `ExpectedArrivals.jsx`
- Consolidated render logic with early returns for each state
- Modal actions for Approve & Check-in with proper buttons
- Fixed `toLocaleLocaleString()` usage for date formatting

### Bug 2: No-QR Check-in - Search Workflow Added
**Issue:** Security guards can only check in via QR scan; no search alternative
**Fix:**
- Added search mode toggle in `QRScanner.jsx`: "QR Scan" / "Search by Name/Email"
- Search endpoint: `GET /api/visitors/search?q=xxx`
- Results show visitor details (name, email, host, purpose, status, referenceCode)
- Read-only preview before check-in
- Explicit "Confirm Check-in" button for approved visitors
- QR scanning remains as secondary/optional option

### Bug 3: Admin Overview - Error Handling Fixed
**Issue:** "Failed to load overview statistics" reset stats to zeros
**Fix:**
- Error banner now shows "Retry" button for failed API calls
- Statistics are preserved on fetch failure (don't reset to zeros)
- Error displays once with retry action

### Bug 4: Admin Audit - Persistent MongoDB Backend
**Issue:** Hardcoded "in-memory warning" despite MongoDB being available
**Fix:**
- Added `/api/admin/audit-logs` route in `admin.js`
- Mongo-backed `AuditLog` model for persistent event storage
- Pagination support (page, limit, total, pages)
- Removed hardcoded in-memory warning
- Empty history vs failed API handled separately

### Bug 5: Duplicate Trusted Hosts Heading
**Issue:** "Trusted Hosts" heading appeared twice in Admin Dashboard
**Fix:**
- Removed duplicate heading from `AdminHosts.jsx`
- Heading now only appears once in `AdminDashboard.jsx renderHosts()`

### Files Modified:
- `client/src/components/ExpectedArrivals.jsx` - Fixed blank screen, added loading/error/empty states
- `client/src/components/QRScanner.jsx` - Added search workflow for non-QR check-in
- `client/src/pages/AdminDashboard.jsx` - Fixed error handling and removed in-memory warning
- `client/src/components/admin/AdminHosts.jsx` - Removed duplicate heading
- `server/routes/admin.js` - Added `/audit-logs` endpoint
- `server/routes/visitor.js` - Added `visitType` and `scheduledArrival` to search select
- `server/controllers/visitorController.js` - Enhanced checkIn to handle scheduled visits
- `server/controllers/scheduledVisitController.js` - Minor comment update

## Admin Dashboard Features (M10) - Updated

### Hosts Tab (M11)
- View all trusted hosts with status indicator
- Create new host (full name, email, department, phone)
- Deactivate/reactivate hosts
- View host creation date
- **Security**: Only admin role can create/update/deactivate hosts
- **Security**: Only security + admin can view active hosts for registration

### Admin API Endpoints (M11 - Host Management)

```
GET    /api/admin/hosts/active       → Get active hosts (security+admin, read-only)
GET    /api/admin/hosts              → List all hosts (admin only)
GET    /api/admin/hosts/:hostId      → Get host by ID (admin only)
POST   /api/admin/hosts              → Create host (admin only)
PATCH  /api/admin/hosts/:hostId      → Update host (admin only, email immutable)
PATCH  /api/admin/hosts/:hostId/deactivate → Deactivate host (admin only)
```

### Trusted Host Workflow (M11)

**Security Design:**
1. Admin creates host with email (stored in trusted Host collection)
2. Admin activates host (`isActive: true`)
3. Security guard fetches active hosts via `/api/admin/hosts/active`
4. Guard registers visitor using `hostId` (not host email/name)
5. Backend loads host identity from trusted record
6. Approval email sent to trusted host email (not submitted email)

**Email Immutability (V1):**
- Email can only be set during initial host creation
- Update requests with `email` field return 400 with message: "Host email cannot be modified directly. Contact administrator for email changes."
- Duplicate email detection prevents creation of hosts with existing emails

**Historical Records (Backward Compatible):**
- Legacy visitors keep `hostName`/`hostEmail` snapshot fields
- Inactive host references preserved (not deleted)
- Old visitor records remain fully readable

### Visitor Creation with Host Validation (M11)

**POST /api/visitors** (security+admin)
```
Headers: Authorization: Bearer <token>
Body: { name, phone, email, purpose, hostId }
→ Validates hostId against active Host records
→ Loads hostName/hostEmail from trusted record
→ Creates pending visitor
→ Emails host at trusted email address
→ Returns: { message, visitor: { id, name, email, status, createdAt } }
```

**Error Responses:**
- 400: "All fields (name, phone, email, purpose, hostId) are required"
- 400: "Invalid visitor email format"
- 400: "Invalid or inactive host. Select a valid registered host from the directory."
