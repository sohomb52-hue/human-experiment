# Security Summary

Backend security audit, hardening, and performance optimization completed for **THE HUMAN EXPERIMENT** on the existing Firebase project (`possible-transformer-fcbh2`, Firestore DB `ai-studio-98eba09b-7967-4c68-ac09-1750a5501c2b`), Express dev/production server, Vercel serverless API routes, and React/TypeScript SPA frontend.

## Implemented Controls
1. **Server-Side Firebase Authentication & Optional App Check (`/server/authMiddleware.mjs`, `/api/experiment/*.js`, `/server/vercelAdapter.mjs`)**
   - All five AI endpoints (`/api/experiment/generate`, `/stage2`, `/consequence`, `/interrogate`, `/analyze`) require `Authorization: Bearer <Firebase ID Token>`.
   - Cryptographic RS256 signature verification against Google's X509 certificates (`securetoken@system.gserviceaccount.com`) validates `alg`, `kid`, `aud`, `iss`, `sub`, `exp`, `iat`, `auth_time`, and `email_verified === true` (overrideable via `ALLOW_UNVERIFIED_EMAIL_API=true`).
   - Identity is extracted strictly from verified `uid`; frontend UID/role fields are rejected by key allowlists.
   - Optional Firebase App Check JWKS verification (`X-Firebase-AppCheck`) is built in and activated via `FIREBASE_APP_CHECK_ENFORCE=true` alongside `VITE_FIREBASE_APP_CHECK_SITE_KEY`.

2. **Firestore Security Rules & Indexes (`/firestore.rules`, `/firestore.indexes.json`, `/security_spec.md`, `/firebase-blueprint.json`)**
   - Global default-deny (`allow read, write: if false`).
   - Verified UID ownership (`isVerifiedUser()`, `isParentUserOwner`, `isParentUserOwnerOrAtomicCreate`) across `/users/{userId}`, `/users/{userId}/progress/current`, `/users/{userId}/experiments/{experimentId}`, `/users/{userId}/conversations/{conversationId}`, `/users/{userId}/achievements/{achievementId}`, and legacy `/sessions/{sessionId}`.
   - Immutable ownership fields (`ownerId`/`userId`), field allowlists (`hasOnly`), type/size validation, `completedAt == request.time` enforcement on `status == 'completed'`, and `/experiments/{experimentId}` locked behind `isVerifiedUser()`.
   - Rules validated via ESLint `@firebase/eslint-plugin-security-rules` and deployed via `fax.DeployRules`.
   - Composite indexes added in `/firestore.indexes.json` for cursor-paginated archive queries and legacy session ordering.

3. **AI Security, Validation, Rate Limiting & Error Sanitization (`/server/eveService.mjs`, `/server/rateLimiter.mjs`, `/server/monitoring.mjs`, `/server.mjs`, `/vercel.json`)**
   - Strict key allowlists (`assertAllowedKeys`) reject unexpected/mass-assignment fields with `400 VALIDATION_ERROR`.
   - Control-character stripping and `<SUBJECT_INPUT>` prompt-injection fencing wrap all user-supplied text.
   - Per-UID per-endpoint sliding-window rate limits, daily quotas, concurrency caps (`MAX_CONCURRENT_AI_PER_UID`), cooldowns, and duplicate in-flight coalescing (`AI_DUPLICATE_WINDOW_MS`) backed by Upstash/Vercel KV REST (`KV_REST_API_URL`/`KV_REST_API_TOKEN`) when configured, signed `HttpOnly; SameSite=None; Secure` cookies (`eve_rl`), and in-memory fallback.
   - `64KB` request body limit (`413 PAYLOAD_TOO_LARGE`), strict Origin/CORS allowlist (`403 FORBIDDEN_ORIGIN`), iframe-compatible security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store`, intentionally omitting `X-Frame-Options`).
   - Privacy-safe structured logging (`/server/monitoring.mjs`) anonymizes UIDs via SHA-256 hash and redacts tokens, API keys, emails, reasoning, transcripts, and prompts. Upstream AI errors never leak raw keys, URLs, or model attempt details.

4. **Frontend Auth Integration & Query Optimization (`/src/firebase.js`, `/src/services/apiClient.js`, `/src/services/persistence.js`, `/src/services/userIsolation.js`, `/src/App.jsx`, `/src/components/ArchiveScreen.jsx`, `/src/components/ExperimentWorkspace.jsx`)**
   - Automatic `Authorization` + optional `X-Firebase-AppCheck` + `X-Idempotency-Key` headers with single forced token refresh on `401 AUTH_EXPIRED` and fail-fast on `401`/`403`/`413`.
   - Cursor-based Archive pagination (`fetchUserExperimentsPage` with `limit(13)`), bounded collection reads, skipped redundant legacy `/sessions` scan when `/experiments` returns items, atomic `writeBatch` delete, singleton-only `onSnapshot` listeners, `>= 1500ms` debounced draft writes with dirty-check signature deduplication, honest cloud error propagation, and inline Google Sign-In action when unauthenticated.

## PoC Verification
- **Automated Unit & Security Suite**:
  - `node --test server/security.test.mjs server/eveService.test.mjs src/services/apiClient.test.js src/services/userIsolation.test.js src/utils/decisionTree.test.js firestore.rules.test.mjs` -> **31/31 passed** (RSA-2048 JWT verification, App Check toggle, Origin enforcement, 64KB cap, rate limits, concurrency, coalescing, mass-assignment rejection, `<SUBJECT_INPUT>` fencing, upstream/log redaction, paginated hydration, and decision tree traversal).
  - `node --test firestore.rules.test.mjs` -> **5/5 passed**.
- **Build, Lint, Secret Scan & Rules Deploy**:
  - `compile_applet` (`vite build`) -> **Succeeded**.
  - `lint_applet` (`eslint src api server server.mjs vite.config.js scripts firestore.rules`) -> **0 errors, 0 warnings**.
  - Bundle secret scan (`dist/`) -> **0 server secrets (`GEMINI_API_KEY`, `KV_REST_API_TOKEN`, `RATE_LIMIT_SIGNING_SECRET`)**; only the expected public Firebase Web SDK config `apiKey` is present.
  - `fax.DeployRules` RPC -> **Succeeded (`{}`)**; hardened `/firestore.rules` live.
- **Live HTTP Endpoint & Browser Verification (`http://localhost:3000`)**:
  - `GET /api/health` -> `200 OK` with `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and no `X-Frame-Options`.
  - Unauthenticated `POST /api/experiment/generate` -> `401 Unauthorized` (`AUTH_REQUIRED`).
  - Cross-origin `POST /api/experiment/generate` (`Origin: https://evil.example`) -> `403 Forbidden` (`FORBIDDEN_ORIGIN`).
  - Oversized 70KB `POST /api/experiment/generate` -> `413 Payload Too Large` (`PAYLOAD_TOO_LARGE`).
  - Browser E2E (`playwright-cli` Chromium at `1440x900`): Verified Control Room render, inline Google Auth + Offline Calibration prompt, 5-stage experiment flow (Decision -> Variable Shift -> Consequences -> Interrogation -> Analysis -> Save to Archive -> Archive Logs entry visible), with **0 console errors and 0 warnings**.

## Manual Production Configuration Remaining
- Enable **Firebase App Check** (reCAPTCHA Enterprise) in Firebase Console and set `VITE_FIREBASE_APP_CHECK_SITE_KEY` + `FIREBASE_APP_CHECK_ENFORCE=true` in Vercel environment variables to enforce hardware/app attestation.
- Configure **Upstash / Vercel KV** (`KV_REST_API_URL`, `KV_REST_API_TOKEN`) and a random `RATE_LIMIT_SIGNING_SECRET` in Vercel environment variables so rate limits and daily AI quotas persist globally across stateless serverless instances.
- Deploy `/firestore.indexes.json` via Firebase CLI (`firebase deploy --only firestore:indexes`) if cursor-paginated queries prompt index creation on a fresh environment.
