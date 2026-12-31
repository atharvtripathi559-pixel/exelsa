# Exelsa Firestore Security Specification

## 1. Data Invariants
1. Only a verified Google Sign-In user with `request.auth.token.email == 'atharvtripathi559@gmail.com'` AND `request.auth.token.email_verified == true` can create, update, or delete `/opportunities/{id}`, read/write `/app_settings/{id}`, read/write `/ai_scout_logs/{id}`, or read/resolve/delete `/reports/{id}`.
2. A student's profile (`/users/{userId}`) and tracker entries (`/users/{userId}/tracker/{opportunityId}`) are readable and writable strictly by `userId == request.auth.uid` (or admin).
3. Published opportunities (`/opportunities` where `status == 'published'`) are publicly readable; `review_queue` listings are strictly admin-only.
4. Student project posts (`/projects/{projectId}`) never store personal email addresses or phone numbers. Only the creator (`creatorUid == request.auth.uid`) or admin may edit/delete a project.
5. Team join requests (`/projects/{projectId}/requests/{requestId}`) are readable only by the applicant, the parent project creator, or admin. Once a request moves out of `'pending'` (`'accepted'` or `'declined'`), it is locked from further non-admin edits.
6. All timestamps (`createdAt`, `updatedAt`) are strictly verified against `request.time`. All document IDs match `^[a-zA-Z0-9_\-]+$` and `size() <= 128`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Admin Spoof**: `auth: { email: 'atharvtripathi559@gmail.com', email_verified: false }` writing to `/opportunities/x` -> **DENIED**.
2. **Non-Admin Opportunity Tamper**: Regular verified student updating `/opportunities/opp-1` -> **DENIED**.
3. **Non-Admin AI Settings Overwrite**: Regular student updating `/app_settings/global` -> **DENIED**.
4. **Non-Admin Scout Log Read/Write**: Regular student reading `/ai_scout_logs` -> **DENIED**.
5. **Cross-User Profile Read**: Student A reading `/users/studentB` -> **DENIED**.
6. **Cross-User Tracker Write**: Student A writing `/users/studentB/tracker/opp-1` -> **DENIED**.
7. **Shadow Field Injection**: Creating `/users/u1` with extra key `isAdmin: true` -> **DENIED**.
8. **Project Creator Spoofing**: Student A creating `/projects/p1` with `creatorUid: 'studentB'` -> **DENIED**.
9. **Project Spots Overflow**: Updating `filledSpots: 99` when `totalSpots: 4` -> **DENIED**.
10. **Terminal Request Reopen**: Project creator updating an already `'accepted'` request back to `'pending'` -> **DENIED**.
11. **Non-Owner Request Read**: Student C reading `/projects/p1/requests/r1` belonging to Student B -> **DENIED**.
12. **Client Timestamp Forgery**: Creating `/reports/r1` with `createdAt: '2020-01-01'` instead of `request.time` -> **DENIED**.
