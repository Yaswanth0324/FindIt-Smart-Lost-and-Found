# FindIt – Smart Peer-to-Peer Lost and Found Platform

![Stack](https://img.shields.io/badge/Stack-MERN-0d9488)
![Backend Tests](<https://img.shields.io/badge/Server%20Tests-15%20Passing%20(Vitest)-16a34a>)
![License](https://img.shields.io/badge/License-Not%20Specified-slate)

**FindIt** is a full-stack MERN (MongoDB, Express.js, React, Node.js) peer-to-peer lost and found platform designed for campuses, offices, libraries, shopping malls, and public spaces. Unlike traditional notice-board systems that rely on manual administrators or expose sensitive item details publicly, FindIt connects losers and finders directly through privacy-preserving reports, weighted smart matching, private ownership evidence verification, consent-based contact sharing, and two-party handover confirmation.

---

## Table of Contents

1. [Project Title and Introduction](#1-project-title-and-introduction)
2. [Problem Statement](#2-problem-statement)
3. [Features and Functionality](#3-features-and-functionality)
4. [Technology Stack](#4-technology-stack)
5. [Application Architecture](#5-application-architecture)
6. [Database Design](#6-database-design)
7. [Application Workflows](#7-application-workflows)
8. [Security and Validation](#8-security-and-validation)
9. [Project Folder Structure](#9-project-folder-structure)
10. [Prerequisites](#10-prerequisites)
11. [Installation and Setup](#11-installation-and-setup)
12. [Environment Variables](#12-environment-variables)
13. [Running the Application](#13-running-the-application)
14. [API Documentation](#14-api-documentation)
15. [Screenshots and Demonstration](#15-screenshots-and-demonstration)
16. [Testing](#16-testing)
17. [AI-Assisted Development Experience](#17-ai-assisted-development-experience)
18. [Specific Code0 Development Activities](#18-specific-code0-development-activities)
19. [Known Limitations](#19-known-limitations)
20. [Future Enhancements](#20-future-enhancements)
21. [Contributing](#21-contributing)
22. [License](#22-license)
23. [Author](#23-author)

---

## 1. Project Title and Introduction

Recovering a misplaced item often fails because there is no trusted middle ground between posting publicly on social channels (where anyone can fabricate a claim) and turning items over to slow, centralized desks.

FindIt solves this through:

- **Privacy-first listings:** Found-item photos stay hidden from non-owners, and private identifying details/photos on lost reports are accessible only to the reporter.
- **Direct peer-to-peer verification:** The person holding a found item reviews private ownership evidence (descriptions, photos, PDFs/receipts) directly—without mandatory administrator bottlenecks.
- **Dual-direction recovery:** Supports both _"This is my item"_ claims on found reports and _"I found this"_ responses on lost reports.
- **Accountable recovery completion:** Contact details are shared only with consent, safe public meetup spots are encouraged, and items transition to `RECOVERED` only when both parties confirm handover/receipt.

---

## 2. Problem Statement

| Challenge                                     | How FindIt Addresses It                                                                                                                        |
| :-------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| **Difficulty connecting owners & finders**    | Centralized search/filter catalog paired with automated weighted similarity suggestions (`LOST` vs. `FOUND`).                                  |
| **Lack of centralized discovery**             | Filterable public directory segmented into Lost and Found listings with keyword, category, location, and date-range filters.                   |
| **Difficulty verifying genuine ownership**    | Structured claim forms supporting private identifying descriptions, private photos, and supporting receipts/PDFs.                              |
| **Risk of fraudulent ownership claims**       | Public `FOUND` listings hide photos across both UI and API; private item notes stay excluded from public API responses.                        |
| **Lack of transparent recovery coordination** | Consent-gated phone sharing, public meeting recommendations, _"I will meet and collect"_ intent tracking, and two-party handover confirmation. |

---

## 3. Features and Functionality

### Authentication

- **Fully implemented:** User registration, login, logout, `bcryptjs` password hashing (`genSalt(10)`), JWT signing (`jsonwebtoken`), dual `Authorization: Bearer` header + `httpOnly` cookie authentication, profile editing (name, phone, password change, avatar image upload), and protected frontend/backend routes.
- **Partial/Note:** `POST /api/auth/logout` clears the `token` cookie and frontend clears `localStorage`, while previously issued stateless JWTs remain valid until natural `1d` expiration (no server-side revocation list).

### Lost and Found Management

- **Fully implemented:** Create lost reports (`POST /api/items/lost`) with public details/photos (`<=3`) and private identifying details/photos (`<=4`); create found reports (`POST /api/items/found`); browse and search active/pending reports by keyword, category (preset or custom), location, type, and date range (`GET /api/items`, `GET /api/items/search`); view item details; edit/close or delete personal reports from My Items (deletion blocked once `CLAIMED` or `RECOVERED`).
- **Partial/Note:** `PUT /api/items/:id` appends new images and updates fields, but does not support deleting individual previously uploaded photos or clearing previously set optional `privateDetails` strings to empty text.

### Ownership Verification

- **Fully implemented:** Flow 1 claims on `FOUND` items (with optional existing lost-report linking or automatic `LOST` report creation), image/PDF evidence uploads (`additionalImages` `<=4`, `supportingDocuments` `<=2`), self-claim prevention (`400`), duplicate active-claim prevention (`409` via MongoDB partial unique index), single-approved-claim enforcement (`409`), claimant cancellation while `PENDING`/`UNDER_REVIEW`, finder `UNDER_REVIEW`/`APPROVED`/`REJECTED` decisions, and Flow 2 _"I found this"_ responses on `LOST` items (`POST /api/claims/found-response`).
- **Partial/Note:** Although `POST /api/claims/found-response` supports `publicImages` on the backend, the Flow 2 modal in [ItemDetailsPage.jsx](client/src/pages/items/ItemDetailsPage.jsx) currently collects text location, date, phone, handover location, and notes without a file picker.

### Smart Matching

- **Fully implemented:** Compares opposite-type open reports (`ACTIVE` and `CLAIM_PENDING`, excluding the user's own reports and closed/claimed/recovered items) using normalized text tokenization and weighted scoring:
  - **Item Name:** 30%
  - **Category:** 20%
  - **Location:** 20%
  - **Date Proximity:** 15% (1.0 within 1 day, decaying linearly to 0 at 30+ days)
  - **Description:** 15%
- Persists deduplicated `Match` records, renders factor-by-factor score breakdowns, and explicitly displays the disclaimer that **matching scores are automated suggestions only and never constitute proof of ownership**.

### Notifications

- **Fully implemented:** MongoDB-backed in-app notifications for `POTENTIAL_MATCH` (score `>= 45`), `CLAIM_RECEIVED`, `CLAIM_APPROVED`, `CLAIM_REJECTED`, `CONTACT_SHARED`, and `HANDOVER_CONFIRMED`, plus pagination, unread filtering, mark-as-read, and mark-all-read.
- **Partial/Note:** `useNotifications()` polls `/api/notifications` every 30 seconds per mounted component rather than using shared React Context, so unread badges in the navbar/sidebar can lag briefly after reading notifications in [NotificationsPage.jsx](client/src/pages/notifications/NotificationsPage.jsx). Real-time Socket.IO and Nodemailer email notifications are not implemented yet.

### Contact Sharing and Recovery

- **Fully implemented:** Consent-based phone and preferred public handover location sharing (`PATCH /api/claims/:id/share-contact` or during approval), revocable anytime, automatic `Handover` creation on approval or Flow 2 found-response, owner _"I will meet and collect"_ confirmation (`PATCH /api/handovers/:id/will-collect`), independent finder (`"Handover successful"`) and owner (`"Item received successfully"`) confirmations, and automatic update of both `LOST` and `FOUND` items to `RECOVERED` only when both parties confirm.

### User Dashboard

- **Fully implemented:** Overview metrics, My Items, My Claims, Claims Received, Potential Matches, Notifications, Handovers (with progress tracker), Profile, plus dedicated About, Contact & Support, and 404 pages.
- **Known UI Bug:** On [DashboardPage.jsx](client/src/pages/dashboard/DashboardPage.jsx), the _"Recent claims received"_ preview displays `claimantId.name` instead of `finderId.name` for Flow 2 (`initiatedBy: 'FINDER'`) responses (the full [ReceivedClaimsPage.jsx](client/src/pages/claims/ReceivedClaimsPage.jsx) and [ClaimCard.jsx](client/src/components/claims/ClaimCard.jsx) display the counterparty accurately).

---

## 4. Technology Stack

| Layer             | Technologies Used (Verified from `package.json`)                                                                                                                                                                                                                                                                                   |
| :---------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend**      | React `^19.1.0`, Vite `^6.2.5`, JavaScript (ES Modules), Tailwind CSS `^4.1.3` (`@tailwindcss/vite`), React Router DOM `^7.5.0`, Axios `^1.8.4`, React Context API, Lucide React `^0.487.0`, React Hot Toast `^2.5.2`                                                                                                              |
| **Backend**       | Node.js, Express.js `^5.1.0` (ES Modules), MongoDB Atlas, Mongoose `^8.13.2`, JWT (`jsonwebtoken` `^9.0.2`), `bcryptjs` `^3.0.2`, Multer `^1.4.5-lts.2` (memory storage + `Buffer`), `express-validator` `^7.2.1`, `helmet` `^8.1.0`, `cors` `^2.8.5`, `express-rate-limit` `^7.5.0`, `cookie-parser` `^1.4.7`, `dotenv` `^16.5.0` |
| **Dev & Testing** | Vitest `^3.1.1`, Supertest `^7.1.0`, Nodemon `^3.1.9`, Concurrently `^9.1.2`, Git, GitHub, VS Code, Antigravity, Code0 VS Code Extension                                                                                                                                                                                           |

---

## 5. Application Architecture

### Request, Auth & Media Storage Flow

```mermaid
flowchart LR
    UI["React + Vite Client (client/)"] -->|"Axios HTTP JSON / multipart + Bearer JWT & Cookie"| API["Express 5 REST API (server/app.js)"]
    API -->|"helmet, cors, rateLimit, cookieParser"| MW["Route Middleware (protect, optionalAuth, uploadMiddleware, validateRequest)"]
    MW --> CTRL["Controllers (auth, item, claim, match, notification, handover)"]
    CTRL --> SVC["Services (matchingService, verificationService, notificationService)"]
    SVC --> ODM["Mongoose Models & Binary Buffer Schemas"]
    ODM --> DB[("MongoDB Atlas — findit DB")]
    UI -.->|"AuthImage / Blob + Bearer JWT"| CTRL
```

### Layer Responsibilities

- **`client/src/services/`**: Configured Axios client (`withCredentials: true`, Bearer interceptor, 401 redirect & error normalizer) plus resource API modules.
- **`client/src/context/` & `hooks/`**: `AuthProvider` session restoration, `useAuth`, `useApi`, and `useNotifications`.
- **`server/middleware/`**: JWT verification (`protect`, `optionalAuth`), `multer.memoryStorage()` upload limits and binary magic-byte validation (`uploadMiddleware.js`), `express-validator` error formatting (`validationMiddleware.js`), and centralized Mongo/JWT/Multer error formatting (`errorMiddleware.js`).
- **`server/controllers/`**: HTTP request/response handling and strict serialization (`serializePublicItem`, `serializeOwnerItem`).
- **`server/services/`**: Weighted similarity matching (`matchingService.js`), claim/contact/handover state rules (`verificationService.js`), and notification triggers (`notificationService.js`).
- **`server/models/`**: Mongoose schemas with field-level privacy (`select: false`), partial unique indexes, text indexes, and embedded media `Buffer` subdocuments.

---

## 6. Database Design

FindIt persists all data—including validated uploaded images and claim PDFs—in MongoDB Atlas (`findit` database) across six collections:

| Collection          | Model File                      | Purpose & Key Design Details                                                                                                                                                                                                                                                                                                                                                                                                                  |
| :------------------ | :------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`users`**         | `server/models/User.js`         | User accounts (`name`, unique `email`, hashed `password` with `select: false`, `phone`, `role: 'USER'`, `isActive`, `profileImage` with `Buffer` `data` and URL).                                                                                                                                                                                                                                                                             |
| **`items`**         | `server/models/Item.js`         | `LOST` and `FOUND` reports (`userId`, `type`, `itemName`, `category`, `description`, `location`, `date`, `status`), text index on name/description/location/category, `publicImages` (`Buffer`), `privateImages` (`select: false` `Buffer`), and `privateDetails` (`select: false`).                                                                                                                                                          |
| **`claims`**        | `server/models/Claim.js`        | Ownership claims linking `lostItemId`, `foundItemId`, `claimantId`, and `finderId`, supporting `initiatedBy` (`CLAIMANT` / `FINDER`), `submittedEvidence` (text + `Buffer` images/PDFs), `verificationStatus`, `decision`, `reviewRemarks`, and `contactSharing` (`finderConsented`, `sharedPhone`, `preferredHandoverLocation`). Enforces unique active claimant/item pairs and max one `APPROVED` claim per found item via partial indexes. |
| **`matches`**       | `server/models/Match.js`        | Deduplicated `(lostItemId, foundItemId)` candidate pairs with `score` (0–100), factor `breakdown`, and `notified` flag.                                                                                                                                                                                                                                                                                                                       |
| **`notifications`** | `server/models/Notification.js` | In-app notifications (`POTENTIAL_MATCH`, `CLAIM_RECEIVED`, `CLAIM_APPROVED`, `CLAIM_REJECTED`, `CONTACT_SHARED`, `HANDOVER_CONFIRMED`) linked to related item, claim, or handover IDs.                                                                                                                                                                                                                                                        |
| **`handovers`**     | `server/models/Handover.js`     | Recovery confirmations (`claimId` unique, `itemId`, `lostItemId`, `finderId`, `ownerId`, `finderConfirmed`, `ownerWillCollect`, `ownerConfirmed`, `handoverLocation`, `status`, `completedAt`).                                                                                                                                                                                                                                               |

### Entity Relationships

```mermaid
erDiagram
    USERS ||--o{ ITEMS : reports
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ CLAIMS : submits_or_reviews
    ITEMS ||--o{ MATCHES : lost_or_found_pair
    ITEMS ||--o{ CLAIMS : references
    CLAIMS ||--o| HANDOVERS : initiates
    USERS ||--o{ HANDOVERS : confirms_recovery
    ITEMS ||--o{ HANDOVERS : recovers
```

---

## 7. Application Workflows

1. **Registration and Login**: New users register via `POST /api/auth/register` (defaulting `role: 'USER'`, email uniqueness `409`). Login verifies `bcryptjs` hashes, sets an `httpOnly` `token` cookie, returns the JWT for Axios Bearer requests, and redirects to `/dashboard`.
2. **Reporting a Lost Item**: Authenticated users submit public fields, up to 3 `publicImages`, optional `privateDetails`, and up to 4 `privateImages` to `POST /api/items/lost`. Smart matching runs automatically on creation to notify users of scores `>= 45`.
3. **Reporting a Found Item**: Authenticated users submit item details and optional photos to `POST /api/items/found`. Found-item photos are withheld from non-owners in both the UI and API (`serializePublicItem` and `getPublicItemImage`) to prevent fraudulent claims.
4. **Discovering Potential Matches**: Owners view ranked opposite-type matches on `/dashboard/matches` or item detail pages (`GET /api/matches/:itemId`) with score breakdowns and explicit suggestion disclaimers.
5. **Submitting an Ownership Claim (Flow 1 — Found-First)**: On a `FOUND` item detail page, a user (other than the finder) clicks **This is my item** (`/items/:id/claim`), links an existing lost report or lets the backend auto-create one, submits `ownershipDescription` (`>= 10` chars), `distinctiveInfo`, private photos, and PDFs/receipts (`POST /api/claims`). Self-claims (`400`) and duplicate active claims (`409`) are blocked.
6. **Submitting a Found Response (Flow 2 — Lost-First)**: On a `LOST` item detail page, another user clicks **I found this**, enters where/when they found it, handover place, phone, and item notes (`POST /api/claims/found-response`). The backend creates a linked `FOUND` item (`CLAIMED`), an `APPROVED` `Claim` (`initiatedBy: 'FINDER'`), and an `INITIATED` `Handover`, immediately notifying the lost-item owner with handover details (skipping unnecessary re-approval).
7. **Finder Claim Review (Flow 1)**: Finders review private evidence on `/dashboard/claims/received` (`AuthImage` / `openAuthMedia`) and choose **Under review**, **Reject**, or **Approve & share handover** (`PATCH /api/claims/:id/review`). Approval locks out competing claims for that found item and automatically creates a `Handover`.
8. **Contact Sharing**: Finders can optionally consent to share a phone number and public handover location during approval or update/revoke consent later via `PATCH /api/claims/:id/share-contact`.
9. **Handover & Recovery Confirmation**: On **My claims**, **Claims received**, or **Handovers**, the owner can signal _"I will meet and collect"_ (`PATCH /api/handovers/:id/will-collect`), the finder clicks **Handover successful**, and the owner clicks **Item received successfully** (`PATCH /api/handovers/:id/confirm`). Both `Item` records transition to `RECOVERED` only when both confirmations are recorded.

---

## 8. Security and Validation

### Implemented Controls

- **Password & Token Security:** `bcryptjs` password hashing, `select: false` + `toJSON` removal on password hashes and media buffers, JWT expiry (`1d` default), `httpOnly` session cookie.
- **Authorization & Access Control:** Ownership verification on item updates/deletes, match queries, private item images, `FOUND` item images, claim evidence photos/PDFs, claim reviews, contact sharing, and handover confirmations.
- **Upload Hardening:** Multer `memoryStorage()` with `2MB` per-file cap, MIME allowlists (`image/jpeg`, `image/png`, `image/webp`, plus `application/pdf` for claim supporting documents), and binary magic-byte inspection (`hasValidMagicBytes` in [uploadMiddleware.js](server/middleware/uploadMiddleware.js)).
- **Transport & Request Hardening:** `helmet` (`crossOriginResourcePolicy: 'cross-origin'`), origin-checked `cors` (`CLIENT_URL`, `credentials: true`), JSON/URL body limits (`2mb`), `express-rate-limit` on `/api`, `/api/auth/login`, and `/api/auth/register`, and `express-validator` + centralized `errorMiddleware`.

### Known Security & Validation Limitations (Transparent Disclosure)

- **Prior Git History Credential Exposure:** A previous commit (`34eb3df`) contained a `MONGO_URI` in `server/.env.example`. Although `server/.env.example` has since been scrubbed back to `MONGO_URI=`, the Atlas database password must be rotated and commit history cleaned before final public submission.
- **Server Dependency Advisories:** `npm audit --prefix server` reports **7 advisories (4 critical, 3 moderate)**—critical in `mongodb` (via `mongoose` `^8.13.2`) and `tinypool`, moderate in `minimatch` (via `nodemon`) and `@vitest/mocker`; `multer@^1.4.5-lts.2` is also on the deprecated 1.x line. (`npm audit --prefix client` reports 0 vulnerabilities.)
- **Stateless JWT Logout:** Clearing cookies and `localStorage` logs the browser out, but no token blacklist invalidates previously extracted Bearer tokens prior to expiry.
- **Unbounded Image Appends on Edit:** `PUT /api/items/:id` validates per-request upload counts (`<=3` public / `<=4` private per request) rather than total cumulative images stored on the `Item` document across repeated edits.

---

## 9. Project Folder Structure

```text
FindIt/
├── .code0/
│   └── tasks/                      # Code0 task plan tracking (Phase 3)
├── client/                         # React + Vite frontend
│   ├── public/                     # App logo and rounded favicon
│   └── src/
│       ├── assets/
│       ├── components/
│       │   ├── claims/             # ClaimCard, ClaimEvidence, ClaimReviewForm, ShareContactForm, filters
│       │   ├── common/             # AuthMedia, Avatar, Badge, Button, Field, FileUpload, Modal, Pagination, Spinner, States
│       │   ├── items/              # ItemCard, ItemForm, useItemFormState
│       │   ├── layout/             # AuthCardLayout, DashboardHeading, DashboardLayout, Footer, Header, PageShell, PublicLayout
│       │   └── notifications/      # Reserved placeholder folder (.gitkeep)
│       ├── constants/              # Status labels, categories, upload limits
│       ├── context/                # AuthContext
│       ├── hooks/                  # useApi, useAuth, useNotifications
│       ├── pages/
│       │   ├── auth/               # LoginPage, RegisterPage
│       │   ├── claims/             # ClaimItemPage, MyClaimsPage, ReceivedClaimsPage
│       │   ├── dashboard/          # DashboardPage, MyItemsPage, HandoversPage
│       │   ├── home/               # HomePage, AboutPage, ContactPage
│       │   ├── items/              # BrowseItemsPage, ItemDetailsPage, ReportItemPage, EditItemPage
│       │   ├── matches/            # MatchesPage
│       │   ├── notifications/      # NotificationsPage
│       │   └── profile/            # ProfilePage
│       ├── routes/                 # GuestRoute, ProtectedRoute
│       ├── services/               # api.js + auth, item, claim, match, notification, handover services
│       └── utils/                  # format.js, validate.js
├── docs/
│   ├── api/API_DOCUMENTATION.md
│   ├── architecture/ARCHITECTURE.md
│   └── development/DEVELOPMENT.md
├── screenshots/                    # Application screenshots directory
├── server/                         # Node.js + Express backend
│   ├── config/db.js                # MongoDB Atlas connection & graceful shutdown
│   ├── controllers/                # Route handlers (auth, item, claim, match, notification, handover)
│   ├── middleware/                 # Auth, error, Multer upload, validation middleware
│   ├── models/                     # Mongoose schemas (User, Item, Claim, Match, Notification, Handover)
│   ├── routes/                     # Express routers for /api/*
│   ├── services/                   # matchingService, notificationService, verificationService
│   ├── tests/                      # Vitest + Supertest suite & local mongod setup
│   ├── uploads/                    # Placeholder (.gitkeep; Multer uses memoryStorage)
│   ├── utils/                      # ApiError, generateToken
│   ├── validators/                 # express-validator chains (auth, item, claim)
│   ├── app.js                      # Express app middleware & route registration
│   └── server.js                   # Env check, DB connect & HTTP server startup
├── .gitignore
├── package.json                    # Root scripts (dev, client, server)
└── README.md
```

---

## 10. Prerequisites

- **Node.js** 18+ (verified on Node.js 22) and **npm**
- **MongoDB Atlas** account (free tier M0 cluster supported)
- **Local MongoDB Server (`mongod`)** installed (or `MONGO_URI_TEST` configured) if running the automated Vitest backend integration suite
- **Git**
- **VS Code** (or compatible IDE)

---

## 11. Installation and Setup

1. **Clone the repository:**

   ```bash
   git clone https://github.com/Yaswanth0324/FindIt-Smart-Lost-and-Found.git
   cd FindIt
   ```

2. **Install root, frontend, and backend dependencies:**

   ```bash
   npm install
   npm install --prefix client
   npm install --prefix server
   ```

3. **Configure MongoDB Atlas:**
   - Create a cluster in MongoDB Atlas.
   - Under **Database Access**, create a database user with read/write privileges for the `findit` database and note your generated username/password safely.
   - Under **Network Access**, whitelist your current IP address (avoid `0.0.0.0/0` in production).
   - Copy the driver connection string (SRV format) without embedding credentials into any tracked files.

4. **Configure backend environment variables (`server/.env`):**

   ```bash
   cp server/.env.example server/.env
   ```

   Edit `server/.env` with your private `MONGO_URI` and a strong `JWT_SECRET`.

5. **Configure frontend environment variables (`client/.env`):**

   ```bash
   cp client/.env.example client/.env
   ```

6. **Start the application:**
   ```bash
   npm run dev
   ```
   Frontend runs at `http://localhost:5173` and backend API listens at `http://localhost:5000`.

---

## 12. Environment Variables

### Backend (`server/.env`, template in [server/.env.example](server/.env.example))

| Variable         | Required | Example Value                    | Description                                                                                                            |
| :--------------- | :------: | :------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| `PORT`           |    No    | `5000`                           | Express server port (defaults to `5000`).                                                                              |
| `NODE_ENV`       |    No    | `development`                    | Environment mode (`development`, `production`, `test`). Controls cookie `secure`/`sameSite` and rate-limit thresholds. |
| `MONGO_URI`      | **Yes**  | `your_mongodb_connection_string` | MongoDB Atlas SRV connection string.                                                                                   |
| `JWT_SECRET`     | **Yes**  | `your_secret_key`                | Secret key used to sign and verify JWT tokens.                                                                         |
| `JWT_EXPIRES_IN` |    No    | `1d`                             | JWT expiration duration (defaults to `1d`).                                                                            |
| `CLIENT_URL`     |    No    | `http://localhost:5173`          | Allowed CORS origin(s), comma-separated (defaults to `http://localhost:5173`).                                         |
| `MONGO_DB_NAME`  |    No    | `findit`                         | Optional override for MongoDB database name (defaults to `findit` in `db.js`).                                         |

### Frontend (`client/.env`, template in [client/.env.example](client/.env.example))

| Variable       | Required | Example Value           | Description                                                             |
| :------------- | :------: | :---------------------- | :---------------------------------------------------------------------- |
| `VITE_API_URL` |    No    | `http://localhost:5000` | Backend API origin used by Axios (defaults to `http://localhost:5000`). |

> **Important:** `.env` files are excluded via `.gitignore` and must **never** be committed to GitHub. Keep real usernames, passwords, connection strings, and JWT secrets strictly inside local `.env` files.

---

## 13. Running the Application

| Task                                | Command                              | Notes                                             |
| :---------------------------------- | :----------------------------------- | :------------------------------------------------ |
| **Run frontend & backend together** | `npm run dev`                        | Uses `concurrently` from root `package.json`.     |
| **Run backend only (dev)**          | `npm run server`                     | Runs `nodemon server.js` in `server/`.            |
| **Run backend only (prod mode)**    | `npm start --prefix server`          | Runs `node server.js` in `server/`.               |
| **Run frontend only (dev)**         | `npm run client`                     | Runs Vite dev server in `client/`.                |
| **Run backend test suite**          | `npm test --prefix server`           | Runs `vitest run` against isolated temp `mongod`. |
| **Watch backend tests**             | `npm run test:watch --prefix server` | Runs `vitest` in watch mode.                      |
| **Build frontend for production**   | `npm run build --prefix client`      | Outputs production bundle to `client/dist/`.      |
| **Preview production frontend**     | `npm run preview --prefix client`    | Runs `vite preview` in `client/`.                 |

---

## 14. API Documentation

Full request schemas, response payloads, error formats, and status codes are documented in [docs/api/API_DOCUMENTATION.md](docs/api/API_DOCUMENTATION.md). Summary of implemented endpoint groups:

| Group                | Base Path            | Key Endpoints                                                                                                                                                                                                             |
| :------------------- | :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Health**           | `/api/health`        | `GET /` (root status), `GET /api/health`                                                                                                                                                                                  |
| **Authentication**   | `/api/auth`          | `POST /register`, `POST /login`, `GET /me`, `POST /logout`, `PUT /profile`, `GET /profile-image/:userId`                                                                                                                  |
| **Items**            | `/api/items`         | `POST /lost`, `POST /found`, `GET /`, `GET /search`, `GET /my-reports`, `GET /:id`, `GET /:id/public-images/:imageId`, `GET /:id/private-images/:imageId`, `PUT /:id`, `DELETE /:id`                                      |
| **Smart Matching**   | `/api/matches`       | `GET /lost/:lostItemId`, `GET /found/:foundItemId`, `GET /:itemId`                                                                                                                                                        |
| **Ownership Claims** | `/api/claims`        | `POST /`, `POST /found-response`, `GET /my`, `GET /received`, `GET /:id`, `GET /:id/evidence/images/:fileId`, `GET /:id/evidence/documents/:fileId`, `PATCH /:id/review`, `PATCH /:id/share-contact`, `PATCH /:id/cancel` |
| **Notifications**    | `/api/notifications` | `GET /`, `PATCH /:id/read`, `PATCH /read-all`                                                                                                                                                                             |
| **Handovers**        | `/api/handovers`     | `POST /`, `GET /`, `GET /:id`, `PATCH /:id/will-collect`, `PATCH /:id/confirm`                                                                                                                                            |

---

## 15. Screenshots and Demonstration

### Live Deployment URLs

- **Frontend (Vercel):** [https://find-it-smart-lost-and-found.vercel.app](https://find-it-smart-lost-and-found.vercel.app)
- **Backend API (Render):** [https://findit-backend-oqgv.onrender.com](https://findit-backend-oqgv.onrender.com) (`GET /api/health`: [https://findit-backend-oqgv.onrender.com/api/health](https://findit-backend-oqgv.onrender.com/api/health))

### Application Screenshots

#### Home Page

![FindIt Home Page](screenshots/Homepage.png)

#### Login & Registration

![FindIt Login Page](screenshots/login.png)
![FindIt Register Page](screenshots/register.png)

#### Reported Items & Browse Listings

![FindIt Reported Items Listings](screenshots/Reported-items.png)

#### Report Found Item Form

![FindIt Report Found Item Form](screenshots/report-found-item.png)

#### Notifications

![FindIt Notifications Inbox](screenshots/notifications.png)

### Code0 Development Captures

![Code0 Session 1](screenshots/code0-1.png)
![Code0 Session 2](screenshots/code0-2.png)
![Code0 Session 3](screenshots/code0-3.png)

---

## 16. Testing

### Backend Automated Integration Tests (`Vitest + Supertest`)

- **Command:** `npm test --prefix server` (`vitest run`)
- **Database Isolation:** Spawns an isolated temporary local `mongod` instance (`findit_test` in `os.tmpdir()`) via [server/tests/setup.js](server/tests/setup.js) and clears collections after each test—never touching Atlas production data.
- **Latest Verified Result:** **4 test files passed (4/4), 15 tests passed (15/15):**
  - `server/tests/auth.test.js` (5 tests): Registration & password hashing, duplicate `409` rejection, login valid/invalid credentials, invalid/missing JWT `401`, `/me`, `/profile`, `/logout`, and CORS preflight/empty browse checks for the Vercel origin.
  - `server/tests/items.test.js` (5 tests): Lost/found creation with MongoDB `Buffer` images, private photo/detail isolation, search/category/location/pagination, unauthorized `PUT`/`DELETE` `403`, invalid MIME/magic-byte/`>2MB` upload rejections, `FOUND` photo hiding from non-owners, and exclusion of closed items from default browse.
  - `server/tests/matching.test.js` (2 tests): Weighted similarity calculation, opposite-type matching, exclusion of closed/recovered/own items, duplicate `Match` prevention, and match notifications.
  - `server/tests/claims_handover.test.js` (3 tests): Complete Flow 1 (claim without pre-existing lost report, evidence access checks, duplicate claim `409`, unauthorized approval `403`, approval auto-creating handover, consent-gated phone access, two-party confirmation -> `RECOVERED`), pending claim cancellation reverting item to `ACTIVE`, and complete Flow 2 (_"I found this"_ -> _"I will come and collect"_ -> two-party confirmation -> `RECOVERED`).

### Frontend Build & Testing Status

- **Production Bundle (`npm run build --prefix client`):** Verified passing with Vite `v6.4.6` (`1734` modules built cleanly; emits >500 kB chunk-size advisory).
- **Automated Frontend Tests & Linting:** **Not implemented** (`client/package.json` has no Jest/Vitest/RTL test suite, and neither package has an ESLint script).
- **Manual Testing:** Core user journeys and responsive screens were exercised manually in Chrome during development. Note that automated API tests validate Express routes via `app.js` independently of [server/config/db.js](server/config/db.js), while server startup was separately verified against MongoDB Atlas (`GET /api/health` returning `200 OK`).

---

## 17. AI-Assisted Development Experience

Development of FindIt combined structured AI tooling with manual developer review and verification:

- **Antigravity:** Assisted with Phase 1 project scaffolding, Phase 2 backend architecture (Express 5 API, Mongoose schemas, Multer `Buffer` storage, Vitest integration tests), interactive Flow 1/Flow 2 refinements, a comprehensive read-only security/code audit, and pre-submission remediation (`db.js` restoration, `FOUND` photo API restriction, default browse filtering, `AuthMedia` blob loading, About/Contact/404 pages, and documentation).
- **Code0 (VS Code Extension):** Used to plan and implement **Phase 3 (Frontend Development & Backend Integration)** inside VS Code, tracked in [.code0/tasks/6b1a5338a25f3964b6492271.md](.code0/tasks/6b1a5338a25f3964b6492271.md).
- **Independent Developer Verification:** Every AI-generated module was reviewed by the developer—setting up MongoDB Atlas & `.env` files, debugging live browser issues (blank `/dashboard` edge cases, browse search behavior, redundant Flow 2 approval controls, rounded app favicon/logo integration), validating API responses, inspecting `findit` collections in Atlas, and verifying Vitest & Vite build outputs.

---

## 18. Specific Code0 Development Activities

The activities below are documented directly from the tracked Code0 Phase 3 task record ([.code0/tasks/6b1a5338a25f3964b6492271.md](.code0/tasks/6b1a5338a25f3964b6492271.md)). _(Backend Phase 2 implementation, Vitest suite authoring, and post-audit remediation were handled with Antigravity rather than Code0 and are intentionally excluded from this section.)_

### Activity 1: Frontend Design System & Centralized Axios API Integration Layer

- **Problem addressed:** Connecting the React frontend cleanly to all six backend Express resource groups with consistent JWT attachment, multipart file uploads, and normalized error handling.
- **How Code0 assisted:** Planned and scaffolded the Tailwind CSS v4 theme tokens, shared UI primitives, and modular Axios service functions matching backend endpoint contracts and error payloads.
- **Files reviewed or changed:** `client/src/index.css`, `client/src/constants/index.js`, `client/src/utils/format.js`, `client/src/utils/validate.js`, `client/src/services/api.js`, `client/src/services/{authService,itemService,claimService,matchService,notificationService,handoverService}.js`.
- **Independent verification:** Inspected Axios `withCredentials`, Bearer interceptor, and `toApiError` mapping against `server/middleware/errorMiddleware.js`, and ran `vite build` cleanly.
- **Final outcome:** Completed a consistent service and validation layer mirroring backend constraints (`2MB` file limits, MIME allowlists, field lengths).

### Activity 2: Authentication Context, Route Guards & Auth/Profile Pages

- **Problem addressed:** Managing persisted user sessions, guest-only login/register gating, protected dashboard routes, and profile updates with optional avatar images across page reloads.
- **How Code0 assisted:** Built `AuthContext` session restoration via `GET /api/auth/me`, route guards, responsive navigation shells (`PublicLayout`, `DashboardLayout`), and `LoginPage`, `RegisterPage`, and `ProfilePage` forms.
- **Files reviewed or changed:** `client/src/context/AuthContext.jsx`, `client/src/routes/{GuestRoute,ProtectedRoute}.jsx`, `client/src/hooks/{useApi,useAuth,useNotifications}.js`, `client/src/components/layout/*`, `client/src/pages/auth/{LoginPage,RegisterPage}.jsx`, `client/src/pages/profile/ProfilePage.jsx`.
- **Independent verification:** Tested login/register session handling, post-login navigation, and `/api/auth/me` session hydration in Chrome against the Express backend.
- **Final outcome:** Users can register, log in, update profile details/passwords/avatars, and stay within protected or guest routes appropriately. _(Follow-up audit noted `AuthContext` contains a leftover comment-only `useEffect` and `useNotifications` operates per component rather than via Context.)_

### Activity 3: Public Browsing, Item Reporting/Editing & Claim Submission UI

- **Problem addressed:** Giving users intuitive public discovery (lost/found tabs, filters, item details) plus secure reporting and ownership claim forms without leaking private item fields or found photos.
- **How Code0 assisted:** Created `HomePage`, `BrowseItemsPage`, `ItemDetailsPage`, `ReportItemPage`, `EditItemPage`, shared `ItemForm`/`FileUpload` components, and `ClaimItemPage`.
- **Files reviewed or changed:** `client/src/pages/home/HomePage.jsx`, `client/src/pages/items/{BrowseItemsPage,ItemDetailsPage,ReportItemPage,EditItemPage}.jsx`, `client/src/components/items/*`, `client/src/components/common/FileUpload.jsx`, `client/src/pages/claims/ClaimItemPage.jsx`.
- **Independent verification:** Manually tested item reporting, category/search filtering, Flow 1 _"This is my item"_ submissions, and hiding public thumbnails/found photos in Chrome; identified follow-up backend API hardening later applied with Antigravity.
- **Final outcome:** Working reporting, filtered browsing, and multipart claim/edit workflows integrated with the backend endpoints.

### Activity 4: Dashboard, Claims Review, Smart Matches, Notifications & Handovers UI

- **Problem addressed:** Giving finders and owners dedicated views to track reports, inspect private evidence, approve claims with consent-gated contact details, view match breakdowns, manage notifications, and complete two-party handovers.
- **How Code0 assisted:** Implemented `DashboardPage`, `MyItemsPage`, `MyClaimsPage`, `ReceivedClaimsPage`, `ClaimCard`, `ClaimEvidence`, `ClaimReviewForm`, `ShareContactForm`, `MatchesPage`, `NotificationsPage`, and `HandoversPage`.
- **Files reviewed or changed:** `client/src/pages/dashboard/{DashboardPage,MyItemsPage,HandoversPage}.jsx`, `client/src/pages/claims/{MyClaimsPage,ReceivedClaimsPage}.jsx`, `client/src/components/claims/*`, `client/src/pages/matches/MatchesPage.jsx`, `client/src/pages/notifications/NotificationsPage.jsx`, `client/src/App.jsx`.
- **Independent verification:** Reviewed API payloads and component interactions for claim review, contact consent toggling, match score breakdowns, notification read states, and handover confirmations.
- **Final outcome:** Complete dashboard and verification UI connected to live MongoDB-backed endpoints. _(Later audit caught that `DashboardPage` shows `claimantId.name` on Flow 2 received previews and `HandoversPage` retains legacy `InitiateHandoverModal`.)_

---

## 19. Known Limitations

- **`DashboardPage` Flow 2 label:** _"Recent claims received"_ in [DashboardPage.jsx](client/src/pages/dashboard/DashboardPage.jsx) displays `claimantId.name` rather than `finderId.name` on `initiatedBy: 'FINDER'` responses.
- **Non-shared notification badge state:** [useNotifications.js](client/src/hooks/useNotifications.js) uses per-component state + 30s polling rather than React Context, so header/sidebar unread counts can lag briefly after reading notifications.
- **Item edit gaps:** `PUT /api/items/:id` cannot remove previously uploaded photos or reset optional `privateDetails` text to empty, and does not enforce a cumulative photo count cap across repeated edits.
- **Flow 2 photo attachment in UI:** `POST /api/claims/found-response` supports `publicImages` on the backend, but the Flow 2 modal in [ItemDetailsPage.jsx](client/src/pages/items/ItemDetailsPage.jsx) does not expose an image upload field yet.
- **Testing & tooling gaps:** No automated React/Vitest UI test suite or ESLint configuration in `client/` or `server/`; `npm audit --prefix server` reports 7 advisories; legacy unused `InitiateHandoverModal` remains in [HandoversPage.jsx](client/src/pages/dashboard/HandoversPage.jsx); Vite emits a >500 kB main bundle warning without `React.lazy` code-splitting.
- **Additional screenshot coverage:** `screenshots/` includes core UI and Code0 captures (`Homepage.png`, `login.png`, `register.png`, `Reported-items.png`, `report-found-item.png`, `notifications.png`, `code0-1.png`–`code0-3.png`), while dedicated captures for item details, claim review, smart matching, and handovers can still be added later.

---

## 20. Future Enhancements

- Integrate **Socket.IO** for instant push notifications and live badge updates.
- Integrate **Nodemailer** for email alerts on high-confidence matches, claims, and handovers.
- Move `useNotifications` into a shared `NotificationContext` and add route-level `React.lazy` splitting.
- Add ESLint + React Testing Library UI tests and expand backend test coverage (rejected claim re-review blocks, cumulative image caps, rate limits).
- Upgrade `mongoose` and migrate `multer` from 1.x to 2.x to clear `npm audit` server advisories.
- Support deleting individual saved images and clearing optional `privateDetails` fields in `PUT /api/items/:id`.
- Add user abuse-reporting/flagging tools for spam listings and optional photo upload in the Flow 2 _"I found this"_ modal.

---

## 21. Contributing

1. Fork or clone the repository and create a feature branch:
   ```bash
   git checkout -b feature/your-change
   ```
2. Follow ES module conventions, keep secrets out of commits, and test backend changes with `npm test --prefix server` plus `npm run build --prefix client`.
3. Commit clear, scoped changes and open a pull request describing what changed and how it was verified.

---

## 22. License

No license file or software license type has been specified in this repository yet. All rights are currently reserved by the author until a license is explicitly added.

---

## 23. Author

**Yaswanth T**

- GitHub: [https://github.com/Yaswanth0324](https://github.com/Yaswanth0324)
- LinkedIn: [https://www.linkedin.com/in/yaswanth-sde/](https://www.linkedin.com/in/yaswanth-sde/)
