# Security Specification — Classroom QR Survey

## 1. Data Invariants
1. No PII (names, emails, phone numbers, student IDs) is ever stored in `config` or `responses`.
2. Real student submissions in `/responses/{responseId}` MUST use document ID `${round}_${request.auth.uid}` so each anonymous browser/phone session can submit at most once per round.
3. Real student submissions CANNOT be updated or deleted from client SDKs.
4. Only rehearsal submissions (`fake == true` with ID `^fake_[12]_[a-zA-Z0-9_\-]+$`) can be deleted by an authenticated presenter.
5. `round` MUST be integer `1` or `2`.
6. Round 1 answers MUST contain only `hours`, `culture`, and `view` from strict enum allowlists.
7. Round 2 answers MUST contain only `actions`, a non-empty array of 1 to 4 unique strings from `['follow', 'share', 'vietnamese', 'reduce']`.
8. `createdAt` on all responses MUST equal `request.time` (serverTimestamp).
9. `config/state` MUST contain boolean `round1Open` and `round2Open`, and only allowed config keys.

## 2. The "Dirty Dozen" Payloads (Expected PERMISSION_DENIED)
1. Unauthenticated create on `/responses/1_anon123` (`request.auth == null`).
2. Spoofed UID in document ID: authenticated as `uidA`, writing `/responses/1_uidB`.
3. Invalid round `round: 3` at `/responses/3_uidA`.
4. Shadow field injection: `{ round: 1, answers: {...}, createdAt: request.time, isAdmin: true }`.
5. Client-forged timestamp: `createdAt: new Date(2020, 0, 1)` instead of `serverTimestamp()`.
6. Invalid Round 1 enum value: `answers: { hours: "100h", culture: "often", view: "booster" }`.
7. Round mismatch: `round: 1` with Round 2 `answers: { actions: ["follow"] }`.
8. Empty Round 2 actions array: `round: 2, answers: { actions: [] }`.
9. Oversized or non-allowlisted Round 2 action: `round: 2, answers: { actions: ["hack"] }`.
10. Client update attempt on existing real response `/responses/1_uidA`.
11. Client delete attempt on real response `/responses/1_uidA` (`fake != true`).
12. Unauthenticated or non-state write to `/config/other` or with arbitrary shadow key `adminSecret: "x"`.
