# Workspace — NOTARY OS

## Overview

Next.js 14 App Router SaaS application for Notary Office management. Uses Prisma + PostgreSQL for data, bcryptjs for password hashing, and jose for JWT session management.

## Stack

- **Framework**: Next.js 14 (App Router)
- **Monorepo tool**: pnpm workspaces
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Database ORM**: Prisma 5 (PostgreSQL)
- **Auth**: Custom (bcryptjs + jose JWT, httpOnly cookies)
- **Styling**: Tailwind CSS
- **Port**: 5000 (bound to 0.0.0.0 for Replit)

## Structure

```text
/
├── app/
│   ├── actions/
│   │   └── auth.ts         # Server actions: registerAction, loginAction, logoutAction
│   ├── admin/
│   │   └── page.tsx        # Super admin panel (SUPER_ADMIN role only)
│   ├── dashboard/
│   │   └── page.tsx        # Tenant dashboard (plan, staff, users)
│   ├── login/
│   │   └── page.tsx        # Login form
│   ├── register/
│   │   └── page.tsx        # Notaris registration form
│   ├── globals.css         # Tailwind CSS
│   ├── layout.tsx          # Root HTML layout
│   └── page.tsx            # Redirects to /login
├── lib/
│   ├── auth.ts             # hashPassword, comparePassword (bcryptjs)
│   ├── permissions.ts      # RBAC: can(), getDefaultRoute() — role+position based
│   ├── plan.ts             # PLAN_CONFIG: FREE/BASIC/PRO/BUSINESS/ENTERPRISE
│   ├── prisma.ts           # Prisma singleton client (global for dev hot-reload)
│   ├── session.ts          # JWT session: createSession, getSession, setSessionCookie, clearSession
│   ├── storage.ts          # Google Cloud Storage: presigned upload/download URLs, deleteObject
│   ├── services/
│   │   ├── ajuan.service.ts  # createAjuan, validateAjuan, pickupAjuan, advanceAjuanStatus, STATUS_LABELS, STATUS_COLORS
│   │   └── staff.service.ts  # createStaff, deleteStaff
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection (legacy)
├── prisma/
│   └── schema.prisma       # Tenant + User models with Plan/Role enums
├── middleware.ts            # JWT auth guard — redirects unauthenticated to /login
├── next.config.mjs         # Next.js configuration
├── tailwind.config.ts      # TailwindCSS configuration
├── postcss.config.mjs      # PostCSS configuration
├── pnpm-workspace.yaml     # pnpm workspace
├── tsconfig.json           # Root TS config
└── package.json            # Root package — dev/build/start scripts
```

## Auth System

- Registration creates a `Tenant` + a `User` with role `NOTARIS`
- Passwords hashed with bcryptjs (12 rounds)
- Sessions stored as HS256 JWT in an httpOnly cookie (`session`)
- Secret: `SESSION_SECRET` env var (fallback dev secret in place)
- Middleware protects all routes except `/login` and `/register`

## Plan Config (`lib/plan.ts`)

| Plan       | Price (IDR/month) | Max Staff | Max Transactions |
|------------|-------------------|-----------|-----------------|
| FREE       | 0                 | 1         | 5               |
| BASIC      | 190,000           | 3         | —               |
| PRO        | 290,000           | 6         | —               |
| BUSINESS   | 390,000           | 10        | —               |
| ENTERPRISE | 490,000           | 20        | —               |

## Prisma Models

- `Tenant`: id, name, email (unique), password (hashed), plan (enum), staffLimit, createdAt
- `User`: id, tenantId, name, email, role (enum), createdAt

## Environment Variables Required

- `DATABASE_URL` — PostgreSQL connection string (Prisma)
- `SESSION_SECRET` — Secret key for JWT signing (recommended in production)

## Ajuan Workflow

The Ajuan model tracks notary document submissions through a full lifecycle:

| Status | Action | Who |
|---|---|---|
| PENGAJUAN_DIBUAT | Validate (sets validatedAt/By) | Legal Staff / Admin |
| VERIFIKASI_DOKUMEN → PENYUSUNAN_DRAFT → ... | Advance | Legal Staff / Admin |
| PROSES_TANDA_TANGAN | Pickup (sets isPickedUp, pickedUpBy) | Legal Staff / Admin |
| SELESAI_ARSIP | Final state | — |

**Ajuan fields:** `kodeAjuan` (auto-generated AJU-YYYYMM-XXXX), `judul` (namaKlien), `jenisAkta`, `nomorAkta`, `deadline`, `nilaiTransaksi`, validation fields, pickup fields.

**Pages:**
- `/dashboard/clients` — CS creates new ajuan (input client form)
- `/dashboard/ajuan` — Legal Staff sees list with status, deadline highlighting
- `/dashboard/ajuan/[id]` — Detail page with status pipeline, validate/advance/pickup actions, tracking log, document management

**API Routes:**
- `POST /api/ajuan/create` — create ajuan
- `POST /api/ajuan/validate` — validate (PENGAJUAN_DIBUAT → VERIFIKASI_DOKUMEN)
- `POST /api/ajuan/pickup` — record pickup (→ SELESAI_ARSIP)

**Service layer:** `lib/services/ajuan.service.ts` — all business logic

## Document Management System

File uploads per ajuan, backed by Replit App Storage (Google Cloud Storage via sidecar auth).

**Upload flow (two-step presigned URL):**
1. Client POSTs metadata JSON to `/api/uploads/request-url` → gets `uploadURL` + `objectPath`
2. Client PUTs file directly to `uploadURL` (GCS)
3. Client POSTs metadata to `/api/documents/[ajuanId]` → stores `Document` record in DB

**API Routes:**
- `POST /api/uploads/request-url` — generate presigned PUT URL (authenticated)
- `GET  /api/documents/[ajuanId]` — list documents with presigned download URLs
- `POST /api/documents/[ajuanId]` — save document metadata after upload
- `DELETE /api/documents/delete` — delete document + GCS object (process_ajuan only)

**Prisma model:** `Document` (id, tenantId, ajuanId, name, objectPath, contentType, size, uploadedBy, createdAt)

**Storage lib:** `lib/storage.ts` — `getPresignedUploadUrl`, `getPresignedDownloadUrl`, `deleteObject`

**UI component:** `app/dashboard/ajuan/[id]/DocumentSection.tsx` — client component with upload progress bar, file list, download/delete, emoji file icons

**Permissions:**
- Upload: `process_ajuan` OR `input_client`
- Delete: `process_ajuan` only (Legal Staff, Admin, Notaris)

**Environment:** `DEFAULT_OBJECT_STORAGE_BUCKET_ID`, `PRIVATE_OBJECT_DIR`, `PUBLIC_OBJECT_SEARCH_PATHS` (set by Replit App Storage integration)

## Payment — Midtrans Webhook

Handles incoming payment notifications from Midtrans. Domain-independent — the URL is configured only in the Midtrans dashboard.

**Webhook endpoint:** `POST /api/payment/webhook`

**Security:** SHA-512 signature validated using `order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY`.

**Order ID format (set this when creating payments):** `${planName}-${tenantId}-${Date.now()}`
Example: `BASIC-cldxxx123-1700000000000`

**On successful payment (`settlement` or `capture`):**
1. Updates `Tenant.plan` enum to the new plan
2. Deactivates existing active `Subscription` records for the tenant
3. Creates a new `Subscription` record (linked to `SubscriptionPlan` by name lookup)
4. Creates an `Invoice` record

**Invoice model:** `id, tenantId, orderId (unique), amount, status, paymentMethod, planName, createdAt`

**Environment required:**
- `MIDTRANS_SERVER_KEY` — from Midtrans dashboard (Settings → Access Keys)
- `MIDTRANS_CLIENT_KEY` — for client-side Snap.js integration

**Domain setup:** Set `https://yourdomain.com/api/payment/webhook` in Midtrans dashboard under Settings → Configuration → Payment Notification URL. No code change needed when domain changes.

## Running

```bash
pnpm run dev    # dev server on port 5000
pnpm run build  # production build
pnpm run start  # production server on port 5000
```

After schema changes:
```bash
npx prisma generate   # regenerate client
npx prisma db push    # push schema to DB (when DATABASE_URL is set)
```
