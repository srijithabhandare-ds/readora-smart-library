# READORA Firestore Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Core Data Invariants
1. **Strict Role Separation & Zero Self-Escalation:** A user registering or creating `/users/{uid}` may ONLY set `role == 'STUDENT'` and `accountStatus == 'ACTIVE'`. Only a verified `isAdmin()` (existing `/admins/{uid}` or verified bootstrapped admin `srijithabhandare@gmail.com`) may grant `ADMIN` or `FACULTY` roles or write to `/admins`, `/faculty`, `/books`, `/book_copies`, `/loans`, `/fines`, `/fine_payments`, `/maintenance_records`, `/policies`, `/departments`, `/programmes`, `/courses`, `/subjects`, `/building_floors`, `/library_zones`.
2. **PII Isolation (Pillar 6):** Collections containing email, phone, or Indian postal addresses (`/users`, `/admins`, `/students`, `/faculty`, `/loans`, `/fines`, `/fine_payments`, `/seat_bookings`, `/reservations`, `/ora_conversations`) NEVER permit blanket `isSignedIn()` reads or lists. Access is strictly `isAdmin()` or `ownerUid/studentUid == request.auth.uid`. Non-PII seat slot occupancy is isolated in `/seat_slots` (no student names/emails/IDs).
3. **Master Gate Relational Integrity (Pillar 1):** `/ora_conversations/{conversationId}/messages/{messageId}` strictly fetches the parent `/ora_conversations/{conversationId}` via `get()` to verify `ownerUid == request.auth.uid`.
4. **Atomicity & Cross-Collection Consistency (Pillar 7 & Global Invariant):**
   - Creating a reservation requires `exists(/databases/$(database)/documents/books/$(incoming().bookId))`.
   - Creating a seat booking requires `exists(/databases/$(database)/documents/study_seats/$(incoming().seatId))` AND synchronous atomic creation of `/seat_slots/$(bookingId)` verified via `existsAfter(...)`.
5. **Terminal State Locking:** `loans` in `'RETURNED'`, `reservations` in `'FULFILLED'|'CANCELLED'|'EXPIRED'`, `seat_bookings` in `'COMPLETED'|'CANCELLED'|'NO_SHOW'`, and `fines` in `'PAID'|'WAIVED'` cannot be mutated by non-admins; `fine_payments` receipts are immutable after creation.
6. **Temporal Integrity & Strict Schema:** All `createdAt` / `updatedAt` timestamps must equal `request.time`; every string has `.size()` bounds; every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars); every write enforces `hasAll` + `hasOnly` and action-scoped `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Self-Assigned Admin Escalation (`/users/{uid}` create):** `{ "uid": "u1", "email": "a@u.edu", "fullName": "Mallory", "role": "ADMIN", "accountStatus": "ACTIVE", "createdAt": "<ts>", "updatedAt": "<ts>" }`
2. **Unverified Email Spoofing of Bootstrapped Admin:** Request with `token.email == "srijithabhandare@gmail.com"` and `token.email_verified == false` attempting `GET /students/s1`.
3. **Shadow Field Injection (`/students/{uid}` update):** Student updating own profile with `{ "phone": "+91 9876543210", "isVerified": true, "accountStatus": "ACTIVE" }`.
4. **Cross-Student PII Scraping (`/students` list without owner filter):** Student `u1` querying `GET /students` expecting another student `u2`'s phone/address.
5. **Identity Spoofing on Reservation (`/reservations/{id}` create):** Student `u1` creating reservation with `{ "studentUid": "u2", "bookId": "book-1", "status": "WAITING" }`.
6. **Orphaned Reservation Creation (`/reservations/{id}` create):** Student `u1` creating reservation referencing non-existent `bookId: "book-does-not-exist"`.
7. **State Shortcutting on Reservation (`/reservations/{id}` create):** Student `u1` creating reservation with `status: "READY_FOR_PICKUP"` instead of `"WAITING"`.
8. **Terminal State Mutation (`/reservations/{id}` update):** Student `u1` updating a `"CANCELLED"` or `"FULFILLED"` reservation back to `"WAITING"`.
9. **Sync Vulnerability on Seat Booking (`/seat_bookings/{id}` create without `/seat_slots/{id}`):** Student `u1` creating a seat booking outside a batch without atomically writing `/seat_slots/{id}`.
10. **ID Poisoning / Resource Exhaustion (`/reservations/{badId}` create):** Document ID containing 200+ chars or spaces/slashes (`"../evil id!"`).
11. **Value Poisoning & Backdated Timestamp (`/users/{uid}` update):** Owner updating `fullName` to a 500-char string or setting `updatedAt` to a client-forged past timestamp instead of `request.time`.
12. **Draft Collection Leakage & Cross-Tenant ORA Read:** Student querying `reading_collections` with `status == "DRAFT"`, or User `u1` reading `/ora_conversations/conv_u2/messages/m1`.
