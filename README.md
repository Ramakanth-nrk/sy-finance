# SY Financial Services

Full-stack financial services lead-management and advisor-guided enquiry platform built with **Next.js (App Router)**, **Express.js**, **TypeScript**, **PostgreSQL**, and **Prisma ORM**.

> SY Financial Services acts strictly as a financial services facilitator — not a lender or credit bureau. No automated eligibility checks, credit-score qualification, or guaranteed approvals are performed.

---

## Technology Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Backend**: Node.js, Express.js, TypeScript, Zod, Helmet, CORS, Express Rate Limit
- **Database**: PostgreSQL 17 with Prisma ORM (`@prisma/client`)
- **Authentication**:
  - **Customer**: Mobile number + OTP verification with HTTP-only JWT cookies & CSRF protection
  - **Staff (`SUPER_ADMIN`, `ADVISOR`)**: Email & bcrypt password login with refresh token rotation and RBAC middleware

---

## Project Structure

```text
sy-finance/
├── app/                # Next.js App Router pages (public, /dashboard, /advisor, /admin)
├── components/         # Reusable UI, portal, and service components
├── lib/                # Typed API client and service loaders
├── prisma/             # Prisma schema, migrations, and database config
├── public/             # SY Financial Services logo, favicons, and static assets
└── server/             # Express.js + TypeScript REST API (/api/v1)
```

---

## Prerequisites

- Node.js `v20+` (tested on `v22.13.0`)
- PostgreSQL `17` (or `15+`)
- `npm`

---

## Environment Configuration

Copy `.env.example` to `.env` at the project root and configure your values:

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/sy-finance?schema=public"
NODE_ENV=development
APP_ENV=development
PORT=5000
API_PREFIX=/api/v1
FRONTEND_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1

JWT_ACCESS_SECRET="replace-with-strong-random-access-secret"
JWT_REFRESH_SECRET="replace-with-strong-random-refresh-secret"

SUPER_ADMIN_NAME="SY Super Admin"
SUPER_ADMIN_EMAIL="admin@syfinancial.local"
SUPER_ADMIN_MOBILE="9999999999"
SUPER_ADMIN_PASSWORD="replace-with-strong-password"
```

---

## Setup & Database Initialization

1. **Install dependencies**:
   ```powershell
   npm install
   cd server
   npm install
   ```

2. **Run Prisma migrations and generate client** (from project root):
   ```powershell
   npx prisma migrate deploy
   npx prisma generate
   ```

3. **Seed initial service categories, services, indicative checklists, and Super Admin**:
   ```powershell
   cd server
   npm run seed
   ```

---

## Running in Development

**Backend API (`http://localhost:5000/api/v1`)**:
```powershell
cd server
npm run dev
```

**Frontend (`http://localhost:3000`)**:
```powershell
npm run dev
```

---

## Production Build & Verification

**Backend (`/server`)**:
```powershell
cd server
npm run typecheck
npm run build
npm run start
```

**Frontend (root)**:
```powershell
npx tsc --noEmit
npm run build
npm run start
```
