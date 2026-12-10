# FindIt Architecture Overview

FindIt is a peer-to-peer lost and found platform built on the MERN stack (**MongoDB Atlas**, **Express.js**, **React + Vite**, **Node.js**) with direct owner-finder verification and no mandatory administrator middleman.

## 1. High-Level System Architecture

```text
React + Vite Client (client/)
   │  HTTP + JSON / multipart/form-data
   │  Authorization: Bearer <JWT> + httpOnly `token` cookie
   ▼
Express 5 REST API (server/)
   ├── Middleware: helmet, cors, express-rate-limit, cookie-parser,
   │               authMiddleware (protect / optionalAuth), uploadMiddleware (Multer memoryStorage),
   │               validationMiddleware (express-validator), errorMiddleware
   ├── Controllers: authController, itemController, claimController,
   │                matchController, notificationController, handoverController
   └── Services: matchingService, verificationService, notificationService
   │
   ▼ Mongoose ODM
MongoDB Atlas (`findit` database)
   ├── users
   ├── items          (public details + privateDetails + Buffer images)
   ├── claims         (submittedEvidence + Buffer images/PDFs + contactSharing)
   ├── matches        (deduplicated LOST/FOUND score pairs)
   ├── notifications  (in-app alerts)
   └── handovers      (two-party recovery confirmations)
```

## 2. Privacy & Security Design

1. **No Public Photos on `FOUND` Reports:** `serializePublicItem` omits `publicImages` on `FOUND` reports for non-owners, and `GET /api/items/:id/public-images/:imageId` enforces owner authentication (`401`/`403`) on `FOUND` items so strangers cannot inspect found photos to fabricate claims.
2. **Owner-Only Private Evidence on Items:** `Item.privateDetails` and `Item.privateImages` are marked `select: false` in Mongoose and returned only via `serializeOwnerItem` (`getMyReports`, owner `getItemById`, and `GET /api/items/:id/private-images/:imageId`).
3. **Upload Hardening & Binary Storage:** Multer uses `memoryStorage()` with a 2MB per-file limit, MIME allowlists, and binary magic-byte verification (`JPEG`, `PNG`, `WebP`, `PDF`) before storing files directly as MongoDB `Buffer` subdocuments.
4. **Protected Media Rendering:** The React client renders private item images, `FOUND` item photos (for the owner), and claim evidence via authenticated Axios `blob` requests (`AuthMedia.jsx`) so `Authorization: Bearer` headers work even when cross-origin cookies are restricted.
5. **Consent-Gated Contact Sharing:** Finder phone numbers are exposed only after claim approval and explicit consent (`contactSharing.finderConsented === true`), and safe public meetup spots are recommended.

## 3. Core Verification Flows

- **Flow 1 (Found-First):** Finder posts a `FOUND` item -> Claimant clicks **This is my item** (`POST /api/claims`, linking or auto-creating a `LOST` report) -> Finder reviews private proof (`PATCH /api/claims/:id/review`) and approves with a safe handover location -> Handover is created automatically -> Finder confirms handover, Owner confirms receipt (`PATCH /api/handovers/:id/confirm`) -> Both items become `RECOVERED`.
- **Flow 2 (Lost-First):** Owner posts a `LOST` item -> Finder clicks **I found this** (`POST /api/claims/found-response`) and shares found/handover location & contact -> Linked `FOUND` report, `APPROVED` `Claim` (`initiatedBy: 'FINDER'`), and `Handover` are created immediately -> Owner marks **I will meet and collect** -> Both parties confirm handover/receipt -> Both items become `RECOVERED`.
