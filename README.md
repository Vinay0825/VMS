# VMS - Visitor Management System

A full-stack Visitor Management System for secure facility access control. The system allows visitors to register, hosts to approve/deny visits via email, and security guards to manage physical check-in/check-out via QR codes.

## Project status

Independent, actively developed portfolio project focused on facility access workflows, backend engineering and security. Not a deployed or certified access-control product. Integration verification remains ongoing.

## Technology stack

React, Vite, Tailwind CSS, Node.js, Express, MongoDB/Mongoose, JWT, Nodemailer and QRCode.

## Workflow

Security registers visitor → registered host receives approval request → approved visitor receives QR pass → security verifies pass and confirms check-in → checkout and audit history.

## Project Structure

```
VMS/
├── client/              # React frontend
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── jest.config.js
│   ├── babel.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── setupTests.js
│       ├── context/
│       │   └── AuthContext.jsx
│       ├── pages/
│       │   ├── LoginPage.jsx
│       │   ├── Dashboard.jsx
│       │   └── AdminDashboard.jsx
│       ├── components/
│       │   ├── QRScanner.jsx
│       │   ├── VisitorForm.jsx
│       │   ├── CheckOutForm.jsx
│       │   └── AppShellSidebar.jsx
│       └── __tests__/
├── server/              # Express backend
│   ├── index.js
│   ├── package.json
│   ├── controllers/
│   │   ├── visitorController.js
│   │   ├── hostController.js
│   │   └── visitorController.test.js
│   ├── middleware/
│   │   ├── auth.js
│   │   └── role.js
│   ├── models/
│   │   ├── Visitor.js
│   │   ├── User.js
│   │   └── Host.js
│   ├── routes/
│   │   ├── visitor.js
│   │   ├── admin.js
│   │   └── auth.js
│   └── utils/
│       └── emailService.js
├── PLAN.md              # Development milestones
├── PROGRESS.md          # Current status
├── ARCHITECTURE.md      # System design
└── README.md            # This file
```

## Development Milestones

| Milestone | Description | Status |
|-----------|-------------|--------|
| M1 | Visitor registration with host notification | ✅ Complete |
| M2 | Secure host approval/denial workflow | ✅ Complete |
| M3 | QR pass generation and delivery | ✅ Complete |
| M4 | QR verification, check-in/check-out | ✅ Complete |
| M5 | React frontend foundation | ✅ Complete |
| M6 | Security guard workflow UI | ✅ Complete |
| M10 | Frontend redesign & Obsidian Gate UI | ✅ Complete |
| M11 | Trusted Host Directory (M11 accepted - integration pending) | ⏸️ Integration verification pending |
| M12 | QR verification → Preview → Confirm check-in | ✅ Complete |
| M13 | Camera/USB QR scanning | ✅ Complete |
| M14 | Guard live operational dashboard | ✅ Complete |
| M15 | Persistent audit logs & API fixes | ✅ Complete |

**Note:** Test coverage is at ~48% due to in-memory mocking approach. M9 quality checkpoint would improve this, but core functionality is complete.

## Quick Start

### Prerequisites
- Node.js 18+ 
- MongoDB Atlas account
- Gmail account (for Nodemailer)

### Backend Setup

```bash
cd server
npm install
cp .env.example .env  # Configure environment variables

# Development
npm run dev

# Tests
# Jest is installed as a development dependency.
npx jest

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
```
JWT_SECRET=your_jwt_secret_key
BASE_URL=http://localhost:5000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/vms
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_gmail_app_password
PORT=5000
```

### Frontend (.env)
```
VITE_API_BASE_URL=http://localhost:5000/api
```

## API Endpoints

| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| POST | /api/visitors | Create visitor | Required (security) |
| GET | /api/visitors/approve/:token | Show approval page | None |
| POST | /api/visitors/approve/:token | Approve visitor | None |
| GET | /api/visitors/deny/:token | Show denial page | None |
| POST | /api/visitors/deny/:token | Deny visitor | None |
| POST | /api/visitors/verify-checkin | Check-in visitor | Required (security) |
| POST | /api/visitors/checkout | Check-out visitor | Required (security) |
| POST | /api/visitors/resend-pass | Resend QR pass | Required (security) |
| POST | /api/auth/login | User login | None |

## Test Coverage

- **Backend**: 26 tests reported in project documentation (in-memory mocks; not independently rerun)
- **Frontend**: 57 tests passing
- **Test command**: `npm test` in /client directory
- **Run with in-memory mocks** (no real database required)

### API Endpoints (Updated)

| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| POST | /api/visitors | Create visitor | Required (security) |
| GET | /api/visitors/stats/today | Today's visitor count | Required (security/admin) |
| GET | /api/visitors/stats/active | Active passes count | Required (security/admin) |
| GET | /api/visitors/stats/pending | Pending approvals count | Required (security/admin) |
| GET | /api/visitors/recent-checkins | Recent check-ins (last 10) | Required (security/admin) |
| GET | /api/visitors/recent-checkouts | Recent check-outs (last 10) | Required (security/admin) |
| GET | /api/visitors/search?q=... | Search visitors | Required (security/admin) |
| GET | /api/visitors/approve/:token | Show approval page | None |
| POST | /api/visitors/approve/:token | Approve visitor | None |
| GET | /api/visitors/deny/:token | Show denial page | None |
| POST | /api/visitors/deny/:token | Deny visitor | None |
| POST | /api/visitors/verify-checkin | Check-in visitor | Required (security) |
| POST | /api/visitors/checkout | Check-out visitor | Required (security) |
| POST | /api/visitors/resend-pass | Resend QR pass | Required (security) |
| GET | /api/admin/hosts/active | List active hosts | Required (security/admin) |
| POST | /api/admin/hosts | Create host | Admin only |
| PATCH | /api/admin/hosts/:id | Update host | Admin only |
| PATCH | /api/admin/hosts/:id/deactivate | Deactivate host | Admin only |
| POST | /api/auth/login | User login | None |

## Security Features

- JWT-based authentication with 12h token expiry
- Role-based access control (security, admin)
- XSS prevention via HTML escaping in emails
- No credential exposure in responses
- Atomic database operations prevent race conditions

## Documentation

- [PLAN.md](PLAN.md) - Full milestone roadmap with acceptance criteria
- [PROGRESS.md](PROGRESS.md) - Current status and verification
- [ARCHITECTURE.md](ARCHITECTURE.md) - System design and data flow
- [SYSTEM_GUIDE.md](SYSTEM_GUIDE.md) - User guide and engineering decisions

## License

ISC