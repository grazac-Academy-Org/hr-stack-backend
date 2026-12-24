# HRStack Backend

Backend API service for **HRStack**, built with Node.js, Express 5, and Prisma 7 (PostgreSQL).

## Tech Stack

- **Runtime:** Node.js (v22+)
- **Framework:** Express 5 (`express`)
- **Database & ORM:** PostgreSQL with Prisma 7 (`@prisma/client`, `@prisma/adapter-pg`, `pg`)
- **Authentication:** JWT (`jsonwebtoken`), `bcryptjs`, Google OAuth (`google-auth-library`)
- **Email:** Nodemailer (`nodemailer`)
- **Quality & Testing:** ESLint (`eslint`), Node.js Test Runner (`node --test`), GitHub Actions, Dependabot

## Project Structure

```text
.
├── .github/                  # GitHub Actions workflows, Dependabot, CODEOWNERS
├── prisma/
│   ├── migrations/           # Prisma database migrations
│   └── schema.prisma         # Database schema (User model)
├── src/
│   ├── config/               # Prisma client & email (SMTP) configuration
│   ├── controllers/          # Request handlers
│   ├── routes/               # Express route definitions
│   ├── services/             # Business logic (auth, email, Google OAuth)
│   └── server.js             # Application entry point
├── tests/                    # Automated test suite
├── .env.example              # Environment variable template
├── eslint.config.js          # ESLint configuration
├── package.json
└── prisma7.config.ts         # Prisma 7 CLI configuration
```

## Getting Started

### Prerequisites

- Node.js `v22` or higher
- PostgreSQL database

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/grazac-Academy-Org/hr-stack-backend.git
   cd hr-stack-backend
   ```

2. Install dependencies:
   ```bash
   npm ci
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Fill in the required values in `.env`:

   | Variable | Description |
   |---|---|
   | `PORT` | Server port (defaults to `8080`) |
   | `DATABASE_URL` | PostgreSQL connection string |
   | `EMAIL_HOST` | SMTP host (e.g. `smtp.ethereal.email`) |
   | `EMAIL_PORT` | SMTP port (e.g. `587`) |
   | `EMAIL_USER` | SMTP username |
   | `EMAIL_PASS` | SMTP password |
   | `GOOGLE_CLIENT_ID` | Google OAuth 2.0 Client ID |
   | `JWT_SECRET` | Secret key for signing JWT tokens |

4. Generate the Prisma client and apply migrations:
   ```bash
   npm run build
   npx prisma migrate deploy
   ```

5. Start the server:
   ```bash
   # Development (with nodemon)
   npm run dev

   # Production
   npm start
   ```

## Available Scripts

| Command | Description |
|---|---|
| `npm start` | Start the production server (`node src/server.js`) |
| `npm run dev` | Start the development server with auto-reload (`nodemon`) |
| `npm run lint` | Run ESLint across `src` and `tests` |
| `npm test` | Run automated tests using `node --test` |
| `npm run build` | Generate the Prisma Client (`npx prisma generate`) |

## API Endpoints

### Health Check
- `GET /` — Returns `{ "message": "HRStack Backend API is running" }`

### Authentication (`/api/auth`)
- `POST /api/auth/signup` — Register a new user account
- `POST /api/auth/verify-email` — Verify user email address
- `POST /api/auth/forgot-password` — Request a password reset token
- `POST /api/auth/reset-password` — Reset password using token
- `POST /api/auth/google` — Authenticate via Google OAuth

### Leave (`/api/leaves`)
- `POST /api/leaves` — Submit a leave request (`startDate`, `endDate`, optional `reason`)
- `GET /api/leaves` — List requests; employees see their own, HR/admin see workspace requests
- `GET /api/leaves/balance` — Get annual balance (`year` optional; HR/admin may pass `employeeId`)
- `GET /api/leaves/calendar` — List approved leave (`year` optional, or provide `from` and `to`)
- `PATCH /api/leaves/:id/approve` — Approve a pending request (HR/admin)
- `PATCH /api/leaves/:id/reject` — Reject a pending request with a required `reason` (HR/admin)

Leave entitlement defaults to 7 working days per workspace per calendar year. Requests count weekdays and exclude workspace holidays (including recurring holidays). Pending days are reported separately from approved leave; requests exceeding the annual entitlement or overlapping an existing pending/approved request are rejected.

## Contributing & Pull Request Quality Gate

1. Create a feature branch from `development` (or work from a fork).
2. Before opening a Pull Request targeting `development` or `main`, verify locally:
   ```bash
   npx prisma validate
   npm run lint
   npm test
   npm run build
   ```
3. All Pull Requests must pass the **PR Quality Checks (`Lint, Test & Build`)** GitHub Actions workflow, have required reviewer/Code Owner approvals, and resolve all review conversations before merging.
