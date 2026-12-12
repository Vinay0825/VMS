# VMS Development Plan

## Project Overview
A complete Visitor Management System (VMS) for secure facility access control. The system allows visitors to register, hosts to approve/deny visits, and security guards to manage physical check-in/check-out via QR codes.

## Full-Stack V1 Milestone Roadmap

### Milestone 1: Visitor Registration ✅
**Status:** Complete

**Acceptance Criteria:**
- [x] POST /api/visitors/ validates all input fields (name, phone, email, purpose, hostName, hostEmail)
- [x] Email validation for both visitor and host
- [x] Visitor created with status "pending"
- [x] JWT approval token generated (12h expiry)
- [x] Host receives email with approve/deny links (XSS-safe HTML)
- [x] HTTP 201 response excludes sensitive token
- [x] Email failure returns 500, no silent success
- [x] XSS prevention in email templates

### Milestone 2: Host Approval/Denial ✅
**Status:** Complete

**Acceptance Criteria:**
- [x] GET /approve/:token shows confirmation page (read-only)
- [x] POST /approve/:token changes status to "approved"
- [x] GET /deny/:token shows denial page (read-only)
- [x] POST /deny/:token changes status to "denied"
- [x] JWT verification with 12h expiry check
- [x] Status transitions: pending → approved/denied only
- [x] Atomic findOneAndUpdate prevents race conditions/replay

### Milestone 3: QR Pass Generation ✅
**Status:** Complete

**Acceptance Criteria:**
- [x] Cryptographically secure passCode (crypto.randomBytes(16), 32 hex chars)
- [x] QR code generation using qrcode package
- [x] Minimal QR payload: {k: passCode, v: visitorId, ts: timestamp}
- [x] Denied visitors never receive QR passes
- [x] Re-approval returns 400 (no credential exposure)
- [x] entryTime remains unset until check-in
- [x] QR/email failures handled without exposing passCode
- [x] Failure flags for recovery (passCodeGenerationFailed, passCodeEmailedFailed)

### Milestone 4: Check-in/Check-out ✅
**Status:** Complete

**Acceptance Criteria:**
- [x] Authenticated security guard required for all check-in/out operations
- [x] POST /verify-checkin validates QR payload and checks-in visitor
- [x] POST /checkout records exitTime for checked-in visitors
- [x] POST /resend-pass recovery mechanism
- [x] Atomic check-in: only updates if approved AND entryTime doesn't exist
- [x] Atomic check-out: only updates if entryTime exists AND exitTime doesn't exist
- [x] Invalid/denied/pending/already-checked-in passes rejected with 400
- [x] Clear error messages for duplicate check-in, checkout before entry, repeated checkout
- [x] No passCode exposure in normal responses

### Milestone 5: React Frontend Foundation ✅
**Status:** Complete

**Outcome:** React 18 + Vite development environment implemented with login page, JWT authentication, role-based routing, AuthContext for global state, and production build successful.

### Milestone 6: Security Guard Workflow UI ✅
**Status:** Complete

**Outcome:** Full guard interface with visitor registration form, QR scanner component, check-in/check-out flows, resend pass functionality, and mobile-responsive design.

### Milestone 7: Admin Dashboard ✅
**Status:** Complete

**Outcome:** Admin dashboard with visitor list (filtered by status/date), user management, audit logs, CSV report export, and pass resend capability.

### Milestone 8: Integration & Production Readiness ✅
**Status:** Complete

**Outcome:** Rate limiting, security headers, health check endpoint, Docker configuration, production start script, error handling, and 36 backend + 45 frontend tests passing.

### MILESTONE 9: Quality Checkpoint Before Deployment ⏸️

**Status:** Approved (Not Started)

**Objective:** Address test coverage and integration gaps before proceeding to deployment. This is a mandatory quality checkpoint after the existing frontend implementation.

**Features to Complete:**
- [ ] Analyze and document all frontend test coverage gaps (current: 47.4% vs 60% threshold)
- [ ] Implement Playwright E2E tests for critical user flows (8+ scenarios)
- [ ] Verify all API endpoints integrate correctly with real backend calls
- [ ] Fix or document any failing test scenarios
- [ ] Achieve 60%+ global test coverage
- [ ] Document remaining technical debt and limitations

**Acceptance Criteria:**
- [ ] Playwright tests covering main user flows (8+ scenarios)
- [ ] All 46+ tests pass (backend 36 + frontend 10+)
- [ ] Production build completes without errors
- [ ] Coverage meets 60% threshold (statements, branches, lines, functions)
- [ ] All identified integration points tested and working

### MILESTONE 10: Frontend Redesign & UX 🔍

**Status:** In Review (implemented and verified, awaiting user acceptance)

**Objective:** Complete professional UI overhaul with modern design system, enhanced user experience, and comprehensive verification.

**Work Done:**
- [x] Design system in `client/index.css`: color tokens, typography scale, spacing scale, radii, elevation, component classes (`.btn`, `.card`, `.alert`, `.form-input`, `.table`) and a hand-written utility layer (no dependencies added)
- [x] Redesigned Login page (centered card, branded header, error alert, loading state)
- [x] Redesigned guard Dashboard shell (blue top bar, tab navigation, success banner for check-in)
- [x] Improved App routes/ProtectedRoute states (loading spinner, role redirect)
- [x] Real browser verification via the in-app Chromium browser (Playwright MCP could not launch - Chrome binary not installed)
  - Login page renders with styled card/inputs/button, 0 console errors
  - Dashboard renders (seeded JWT), tab switching to Check-in verified by click
  - Admin dashboard renders (admin JWT), 0 console errors
  - Login form submitted against the real backend: server error "Invalid credentials" displayed in the alert
- [x] Lighthouse audit on Dashboard: accessibility 0.84, best-practices 1.0, SEO 0.6; contrast/label/landmark findings fixed afterwards
- [x] All 45 existing frontend tests still pass; production build succeeds

**Not Done / Limitations:**
- [ ] Responsive layout not visually verified at mobile/tablet widths (available browser tools cannot resize the viewport; CSS breakpoints are implemented but unproven)
- [ ] Playwright MCP E2E scripts and visual regression tests not created
- [ ] WCAG 2.1 AA not fully certified (audit not re-run after fixes)
- [ ] Cross-browser testing and performance profiling

**Dependencies:**
- User explicitly authorized starting M10 before M9; M9 (Quality Checkpoint) remains required before deployment

**Acceptance Criteria:**
- [x] Modern, professional visual design (verified in browser)
- [~] Responsive layout - CSS implemented, desktop verified only
- [~] Real browser verification done (in-app browser), Playwright E2E not available
- [~] Accessibility improved (Lighthouse-driven fixes), not fully AA-verified
- [ ] Visual regression tests for design changes
- [~] UX flows validated: tab switching + login error state

### MILESTONE 11: Trusted Host Directory & Visitor Registration Hardening ✅

**Status:** Implementation-complete, Integration Verification Pending

**Objective:** Implement trusted host directory with proper validation, email immutability, and secure visitor registration workflow.

**Delivered:**
- [x] Host model with fullName, email, department, phone, isActive, createdBy
- [x] Admin CRUD endpoints: GET /api/admin/hosts, GET /api/admin/hosts/:id, POST /api/admin/hosts, PATCH /api/admin/hosts/:id, PATCH /api/admin/hosts/:id/deactivate
- [x] Active host lookup: GET /api/admin/hosts/active (security + admin read-only)
- [x] Visitor creation validates hostId against active Host records
- [x] Backend loads hostName/hostEmail from trusted Host record (ignores submitted values)
- [x] Deactivation (not deletion) for inactive hosts to preserve historical references
- [x] Host email immutable after creation (V1) - update rejects email field
- [x] Duplicate email detection on host creation
- [x] Admin Hosts management UI with CRUD operations
- [x] Host dropdown in Visitor Registration (security guard view)
- [x] Audit logging for host management operations

**API Endpoints:**
- `GET /api/admin/hosts/active` - security+admin, returns active hosts
- `GET /api/admin/hosts` - admin, list all hosts
- `POST /api/admin/hosts` - admin, create host
- `PATCH /api/admin/hosts/:id` - admin, update (email immutable)
- `PATCH /api/admin/hosts/:id/deactivate` - admin, deactivate host
- `POST /api/visitors` - security+admin, validates active hostId

**Integration Verification Required:**
- MongoDB Atlas integration test with live database
- End-to-end workflow: admin creates host → guard registers visitor → approval email sent to trusted email
- Inactive/forged host rejection verification

## MILESTONE 12: QR Verification → Preview → Confirm Check-in

**Status:** Pending (After M11 Integration Verification)

**Objective:** Complete QR-based check-in workflow with preview functionality.

**Planned Work:**
- Security guard checks in visitors via QR scan
- Preview QR code for guests (email/print)
- Confirm check-in with timestamp recording
- Guard dashboard for active visitor monitoring

## MILESTONE 13: Camera/USB QR Scanning

**Status:** Pending

**Objective:** Implement physical QR scanning at checkpoints using device camera.

**Planned Work:**
- Webcam/MediaDevices API integration
- Real-time QR scanning at reception
- Automatic visitor lookup and check-in
- Error handling for poor lighting/blur

## MILESTONE 14: Guard Live Operational Dashboard

**Status:** Pending

**Objective:** Real-time dashboard for security operations.

**Planned Work:**
- Active visitor tracking map
- Check-in flow visualization
- Performance metrics and alerts
- Quick action panel for common tasks

## MILESTONE 15: Persistent Audit Logs & API Defect Fixes

**Status:** Pending

**Objective:** Production-ready audit persistence and API improvements.

**Planned Work:**
- MongoDB audit log collection for persistence
- Audit log retention and archiving policies
- API defect fixes: resend-pass role, getAllVisitors filter implementation
- Health metrics endpoint

## MILESTONE 9: Quality Checkpoint

**Status:** Pending (Required before M12)

**Objective:** Address test coverage and integration gaps.

## Test Status (Updated Post-M11)
- **Backend**: 26 automated tests pass (in-memory mocks)
- **Frontend**: 56 tests pass
- **Coverage**: ~48% (below 60% threshold - M9 requirement)

## Stack

### Backend
- Node.js/Express 5.x
- MongoDB Atlas
- JSON Web Tokens
- Nodemailer (Gmail SMTP)
- qrcode package (v1.5.4)
- crypto (built-in)

### Frontend
- React 18 + Vite
- React Router v6
- Tailwind CSS (or custom styling)
- Axios for API calls
- 45 tests implemented (React Testing Library)

## Security Considerations

### Current Implementation
- JWT-based authentication with 12h token expiry
- Role-based access control (security, admin)
- XSS prevention via HTML escaping in emails
- No credential exposure in responses
- Atomic database operations prevent race conditions

### Planned Security Add-ons
- Rate limiting to prevent brute-force attacks
- CSRF protection for forms
- HTTPS enforcement
- Input sanitization on frontend
- Security headers (CSP, HSTS)

## Known Limitations
- QR pass has no TTL expiration (security enhancement for future)
- No physical checkpoint QR scanning (separate system)
- Host approval requires email delivery
- Current test coverage at 47.4% - needs improvement per M9