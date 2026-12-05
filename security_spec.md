# Security Specification & Payload-First Verification

## 1. Data Invariants
1. Every `/users/{userId}` document is strictly owned by `request.auth.uid == userId` with verified email (`email_verified == true`) and never stores PII (`email`, `phone`, `address`).
2. `ownerId` and `createdAt` on `/users/{userId}` and all nested subcollections are immutable after creation; `updatedAt` must match `request.time`.
3. `/users/{userId}/progress/current` strictly enforces Master Gate parent ownership (`exists(/databases/.../users/$(userId)) || existsAfter(/databases/.../users/$(userId))`), validates zero-safe numerical bounds, and isolates each UID's progression, statistics, and active experiment state.
4. Every `/users/{userId}/experiments/{experimentId}` document belongs strictly to `userId == request.auth.uid` and `ownerId == request.auth.uid`, verifies parent user existence via `get()`, and locks completed runs against tampering (allowing only `personalNotes` and `updatedAt` edits after completion).
5. Every `/users/{userId}/conversations/{conversationId}` document isolates E.V.E. interrogation transcripts strictly to `request.auth.uid == userId` and `ownerId == request.auth.uid`.
6. Every `/users/{userId}/achievements/{achievementId}` document is owned strictly by `request.auth.uid == userId` and `ownerId == request.auth.uid`, with no client tampering or deletion after unlock.
7. `/experiments/{experimentId}` stores shared generated experiment templates separate from private user data and restricts `get`, `list`, and `create` to verified authenticated users (`email_verified == true`, with `createdBy == request.auth.uid` on create).
8. Legacy `/sessions/{sessionId}` documents remain strictly owner-locked (`existing().userId == request.auth.uid`) and enforce `completedAt == request.time` on completion.
9. Every document ID path variable passes `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) on single-document operations, and every string/array field enforces strict `.size()` bounds.
10. All protected `/api/experiment/*` backend endpoints cryptographically verify Firebase ID tokens (`RS256`, issuer, audience, expiry, email verification), enforce per-UID rate limits and concurrency locks, restrict JSON payloads to `64KB` with strict allowlisted fields, and fence untrusted subject text inside `<SUBJECT_INPUT>` blocks.

## 2. The Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1`, `/users/uid1/progress/current`, `/users/uid1/experiments/e1`, `/users/uid1/conversations/c1`, `/users/uid1/achievements/a1`, or `/experiments/e1`.
2. Verified user `uid1` reading, creating, updating, or listing `/users/uid2/...` (cross-account access / identity spoofing).
3. Verified user `uid1` creating `/users/uid1` with an extra shadow field `isAdmin: true` or mismatched `ownerId: 'uid2'`.
4. Unverified email user (`email_verified: false`) attempting any private read or write under `/users/uid1/...` or `/experiments/e1`.
5. User `uid1` updating `ownerId` or `createdAt` on `/users/uid1` or `/users/uid1/progress/current`.
6. User `uid1` writing an oversized `subjectId` (> 32 chars) or invalid ID path `/users/..%2Fadmin`.
7. User `uid1` writing `/users/uid1/progress/otherDoc` (non-`current` progress doc ID) or injecting `experiencePoints: -50` / shadow fields.
8. User `uid1` creating `/users/uid1/experiments/e1` with `ownerId: 'uid2'`, fake client timestamp `createdAt: 2020-01-01`, or backdated `completedAt`.
9. User `uid1` updating a `'completed'` document in `/users/uid1/experiments/e1` to tamper with `expEarned`, `decisions`, or `status`.
10. User `uid1` creating `/users/uid1/conversations/c1` with `ownerId: 'uid2'` or oversized `messages` (> 60 entries).
11. User `uid1` attempting to update or delete an unlocked `/users/uid1/achievements/a1` document, or delete `/users/uid1/progress/current`.
12. User `uid1` writing to an unknown top-level collection `/admin/config` or mutating `/experiments/e1` (caught by default-deny / immutable template rule).
