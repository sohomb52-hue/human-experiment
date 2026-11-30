# Security Specification & Payload-First Verification

## 1. Data Invariants
1. Every `/users/{userId}` document is strictly owned by `request.auth.uid == userId` with verified email (`email_verified == true`) and never stores PII (`email`, `phone`, `address`).
2. `ownerId` and `createdAt` on `/users/{userId}` are immutable after creation; `updatedAt` must match `request.time`.
3. Every `/sessions/{sessionId}` document belongs strictly to `resource.data.userId == request.auth.uid`; both `get` and `list` enforce `resource.data.userId == request.auth.uid`.
4. Once a session reaches `status == 'completed'`, `decisions`, `reasoning`, `confidence`, `consequences`, `analysis`, `expEarned`, `userId`, and `createdAt` are locked; only `personalNotes` and `updatedAt` can be updated.
5. Every `/experiments/{experimentId}` template is immutable once created (`allow update, delete: if false`) and validates `createdBy == request.auth.uid`.
6. Every document ID path variable passes `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) and every string/array field enforces strict `.size()` bounds.

## 2. The Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1`.
2. Verified user `uid1` creating `/users/uid2` (identity spoofing).
3. Verified user `uid1` creating `/users/uid1` with an extra shadow field `isAdmin: true`.
4. Unverified email user (`email_verified: false`) attempting to write `/users/uid1`.
5. User `uid1` updating `ownerId` or `createdAt` on `/users/uid1`.
6. User `uid1` writing an oversized `subjectId` (> 32 chars) or invalid ID path `/users/..%2Fadmin`.
7. User `uid1` listing `/sessions` without matching `userId == uid1` or attempting `get` on `/sessions/sess_uid2`.
8. User `uid1` creating `/sessions/s1` with `userId: 'uid2'` or fake client timestamp `createdAt: 2020-01-01`.
9. User `uid1` updating a `'completed'` session to tamper with `expEarned` or `status`.
10. User `uid1` creating `/experiments/e1` with `createdBy: 'uid2'` or oversized `scenario` (> 4000 chars).
11. User `uid1` updating or deleting an existing `/experiments/e1` document.
12. User `uid1` writing to an unknown top-level collection `/admin/config` (caught by default-deny).
