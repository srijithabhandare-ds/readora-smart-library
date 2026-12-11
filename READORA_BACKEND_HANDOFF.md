# READORA — Backend Integration & Engineering Handoff Specification

**Product:** READORA – Smart University Library System (India Edition + ORA Intelligent Library Assistant)  
**Target Stack:** Java 21 · Spring Boot 3.x · Spring Security (HttpOnly JWT Cookie + CSRF) · Spring Data JPA / Hibernate · Spring JDBC (`JdbcTemplate`) · PostgreSQL 16+ · Maven  
**Frontend Client:** React 19 · TypeScript · Vite · React Router · Zod · Recharts  
**API Base URL:** `VITE_API_BASE_URL=http://localhost:8080/api/v1`

> **Contract Grounding Guarantee:** Every REST endpoint, query parameter, request body, and response schema in this document is derived strictly from the live frontend service modules in `src/services/*.ts` and shared domain types in `src/types/domain.ts` and `src/types/ora.ts`.

---

## 1. Architecture & Responsibility Boundaries

```text
┌────────────────────────────────────────────────────────────────────────────┐
│  React 19 + TypeScript Frontend (Vite SPA)                                 │
│  ├── Admin Portal   (/admin/*)    -> ROLE_ADMIN                            │
│  ├── Faculty Portal (/faculty/*)  -> ROLE_FACULTY                          │
│  ├── Student Portal (/student/*)  -> ROLE_STUDENT                          │
│  └── ORA Assistant  (Floating UI) -> Role-scoped via /api/v1/assistant/*   │
│                                                                            │
│  All requests flow through src/services/apiClient.ts                       │
│  - credentials: 'include' (HttpOnly JWT cookie)                            │
│  - X-XSRF-TOKEN header read from XSRF-TOKEN cookie on mutations            │
│  - Automatic auth state clear on mid-session HTTP 401                      │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    │ HTTPS / JSON (/api/v1/*)
                                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│  External Java 21 Spring Boot Backend (Port 8080)                          │
│  ├── Spring Security Filter Chain (JWT Cookie Auth + RBAC + CSRF + CORS)   │
│  ├── REST Controllers (@RestController under /api/v1/**)                   │
│  ├── Transactional Domain Services (Circulation, FIFO, Occupancy, Fines)   │
│  ├── ORA Orchestrator Service (Server-side Gemini API + Authorized Tools)  │
│  ├── Spring Data JPA / Hibernate Repositories (Transactional OLTP)         │
│  └── JdbcTemplate Reporting Queries (Analytics & Aggregations)             │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    │ JDBC
                                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│  PostgreSQL 16+ Database (Single Source of Truth)                          │
│  - 28 normalized tables · ACID transactions · NUMERIC(12,2) INR precision  │
│  - TIMESTAMPTZ stored in UTC, formatted/evaluated in Asia/Kolkata (IST)    │
└────────────────────────────────────────────────────────────────────────────┘
```

### Strict Architectural Rules
1. **No Node.js business backend, Firebase, Firestore, Supabase, or `localStorage` database.** The preview `server.ts` file inside the AI Studio workspace exists solely to serve the Vite bundle and proxy `/api/ora/generate` while running client-side Demo Mode.
2. **Complete Demo Mode Isolation:** When `VITE_DEMO_MODE=false`, zero code paths in `src/features/`, `src/components/`, or `src/services/` invoke `src/services/demo/*`. All UI components import shared institutional constants (categories, departments, time slots, Indian states) from `src/utils/indiaConstants.ts`.
3. **Server-Side Authority:** All fine amounts, due dates, borrow-limit checks, FIFO reservation promotions, seat-overlap exclusion, role checks, and ownership checks MUST be enforced authoritatively in Spring Boot transactions + PostgreSQL constraints. Frontend validations (Zod) are UX aids only.

---

## 2. Environment Variables & Modes

### Frontend Environment Variables (`.env` / `.env.example`)
| Variable | Example Value | Required | Purpose |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://localhost:8080/api/v1` | Yes | Base URL for all Spring Boot API requests |
| `VITE_DEMO_MODE` | `false` | Yes | `false` for live Spring Boot API; `true` for isolated client-side Demo Mode |

### Preview Host Server-Only Variables (AI Studio Preview Only)
| Variable | Purpose |
| :--- | :--- |
| `GEMINI_API_KEY` | Used exclusively server-side by preview `server.ts` (`/api/ora/generate`). Never prefixed with `VITE_`. |
| `APP_URL` | Optional preview host URL. |

### Recommended Spring Boot Backend Environment Variables (External Java Repo)
| Variable | Purpose |
| :--- | :--- |
| `SPRING_DATASOURCE_URL` | PostgreSQL JDBC URL (`jdbc:postgresql://localhost:5432/readora`) |
| `SPRING_DATASOURCE_USERNAME` | PostgreSQL user (least-privilege app role) |
| `SPRING_DATASOURCE_PASSWORD` | PostgreSQL password (secret manager / env only) |
| `READORA_JWT_SECRET` | 256-bit+ HMAC secret (or RSA private/public keypair) for signing JWTs |
| `READORA_JWT_COOKIE_NAME` | HttpOnly cookie name (e.g., `READORA_AUTH`) |
| `READORA_JWT_EXPIRATION_SECONDS` | Access token TTL (e.g., `28800` for 8h; extended when `rememberMe=true`) |
| `READORA_CORS_ALLOWED_ORIGINS` | Explicit frontend origin(s) (e.g., `http://localhost:3000,https://library.university.edu.in`) |
| `READORA_TIMEZONE` | `Asia/Kolkata` |
| `GEMINI_API_KEY` | Server-side Gemini API key used by `OraAssistantService` (never exposed to clients) |
| `GEMINI_MODEL` | Primary Gemini model alias configured on backend |

---

## 3. Authentication, Session & Spring Security RBAC Specification

### Cookie & CSRF Contract
- **JWT Transport:** Spring Boot issues a signed JWT inside an `HttpOnly`, `SameSite=Lax` (or `SameSite=None; Secure` across cross-origin HTTPS deployments), `Path=/` cookie on successful login/registration. The frontend never reads or stores raw JWTs in `localStorage` or `sessionStorage`.
- **CSRF Protection:** Enable `CookieCsrfTokenRepository.withHttpOnlyFalse()` so Spring Security sets an `XSRF-TOKEN` cookie. `src/services/apiClient.ts` automatically reads `XSRF-TOKEN` and sends it in the `X-XSRF-TOKEN` header on every `POST`, `PUT`, `PATCH`, and `DELETE` request.
- **CORS:** Configure `CorsConfiguration` with `allowCredentials = true`, explicit `allowedOrigins` (never `*`), allowed headers (`Content-Type`, `Accept`, `X-XSRF-TOKEN`), and allowed methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`).
- **Session Expiry:** When any non-`/auth/*` endpoint returns `401 Unauthorized`, `apiClient.ts` invokes the registered unauthorized handler in `AuthProvider.tsx`, immediately clearing `user` state so `ProtectedRoute` redirects the user to their role login page.

### Role-Based Access Control (RBAC) Matrix
| Endpoint Prefix / Pattern | Allowed Roles | Ownership / Extra Rules |
| :--- | :--- | :--- |
| `POST /auth/admin/login`, `POST /auth/faculty/login`, `POST /auth/student/login`, `POST /auth/student/register`, `POST /auth/logout` | Public (`permitAll`) | Login endpoints must reject credentials belonging to a different role (`403` or `401`). |
| `GET /auth/me` | Authenticated (`ADMIN`, `FACULTY`, `STUDENT`) | Returns `401` if no valid JWT cookie. |
| `GET /policies` | Authenticated (`ADMIN`, `FACULTY`, `STUDENT`) | Read-only institutional library policy. |
| `GET /books`, `GET /books/{id}` | Authenticated (`ADMIN`, `FACULTY`, `STUDENT`) | Public/shared catalog read; `GET /admin/books` is Admin-only. |
| `GET /occupancy/**` | Authenticated (`ADMIN`, `FACULTY`, `STUDENT`) | Live floor/zone/seat occupancy read endpoints. |
| `GET /study-seats`, `GET /study-seats/availability` | Authenticated (`ADMIN`, `FACULTY`, `STUDENT`) | Seat listing & slot availability lookup. |
| `/api/v1/admin/**` | `ROLE_ADMIN` ONLY | Strict URL-level rule + `@PreAuthorize("hasRole('ADMIN')")`. |
| `/api/v1/faculty/**` | `ROLE_FACULTY` ONLY | Collections/courses must verify `faculty_id == authenticatedFacultyId`. |
| `/api/v1/student/**` | `ROLE_STUDENT` ONLY | All `/student/me/**` endpoints resolve student strictly from JWT subject/user ID — never trust client-passed student IDs. |
| `POST /reservations`, `DELETE /reservations/{id}` | `ROLE_STUDENT` (cancel also `ROLE_ADMIN`) | Student can only cancel their own reservation (`403` otherwise). |
| `POST /seat-bookings`, `POST /seat-bookings/{id}/check-in`, `POST /seat-bookings/{id}/check-out`, `DELETE /seat-bookings/{id}` | `ROLE_STUDENT`, `ROLE_ADMIN` | Student can only act on their own booking (`403` otherwise); Admin can check-in/out/cancel any booking. |
| `/api/v1/assistant/**` | Authenticated (`ADMIN`, `FACULTY`, `STUDENT`) | Backend derives role from JWT (never trusts role in request body); scopes all tool calls and conversations strictly to `user_id` + `role`. |

---

## 4. Standard Response Envelopes

### Pagination Envelope (`PageResponse<T>`)
Used by `/books`, `/admin/books`, `/admin/students`, `/admin/loans`.
```json
{
  "content": [],
  "page": 0,
  "size": 10,
  "totalElements": 42,
  "totalPages": 5
}
```

### Error Envelope (`ApiErrorPayload`)
Expected on all `4xx`/`5xx` JSON responses (`Content-Type: application/json`):
```json
{
  "status": 400,
  "code": "VALIDATION_ERROR",
  "message": "Human-readable explanation shown in UI alerts/toasts.",
  "fieldErrors": {
    "phone": "Enter a valid Indian mobile number (+91 followed by 10 digits starting 6-9)."
  },
  "timestamp": "2026-12-09T10:30:00+05:30"
}
```

### Standard HTTP Status Codes
- `200 OK` — Successful read or state transition returning entity/result.
- `201 Created` — Resource created (`POST`).
- `204 No Content` — Successful delete, cancel, logout, or feedback acknowledgement.
- `400 Bad Request` — Validation error (`fieldErrors`), malformed Indian phone/PIN, invalid date range, non-positive payment.
- `401 Unauthorized` — Missing, invalid, or expired JWT cookie; invalid login credentials.
- `403 Forbidden` — Role mismatch (e.g., Student hitting `/admin/**`) or cross-user ownership violation.
- `404 Not Found` — Record ID does not exist.
- `409 Conflict` — Duplicate ISBN/email/Student ID/accession number, overlapping seat booking, duplicate active reservation, borrow limit exceeded, unissuable copy condition, payment exceeding pending fine balance.
- `429 Too Many Requests` — Rate limit exceeded (login attempts or ORA chat requests).
- `500 Internal Server Error` — Unhandled server exception (never leak SQL or stack traces).

---

## 5. Complete REST API Contract (`/api/v1`)

All paths below are relative to `VITE_API_BASE_URL` (`http://localhost:8080/api/v1`).

### 5.1 Authentication (`src/services/authApi.ts`)
| Method | Endpoint | Roles | Request Body | Response | Notes / Validation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/admin/login` | Public | `{ identifier, password, rememberMe? }` | `200 AuthUser` + `Set-Cookie` | Validates `role == ADMIN`, active account |
| `POST` | `/auth/faculty/login` | Public | `{ identifier, password, rememberMe? }` | `200 AuthUser` + `Set-Cookie` | Accepts email or `facultyId`; validates `role == FACULTY` |
| `POST` | `/auth/student/login` | Public | `{ identifier, password, rememberMe? }` | `200 AuthUser` + `Set-Cookie` | Accepts email or `studentId`; validates `role == STUDENT` |
| `POST` | `/auth/student/register` | Public | `{ fullName, studentId, email, department, programme?, course, semester, academicYear?, admissionYear?, phone, address?, password }` | `201 AuthUser` + `Set-Cookie` | Unique `email` & `studentId` (`409`); Indian mobile `+91[6-9]\d{9}`; 6-digit PIN; bcrypt password (`>= 8` chars) |
| `POST` | `/auth/logout` | Public/Auth | — | `204 No Content` | Clears HttpOnly JWT cookie (`Max-Age=0`) |
| `GET` | `/auth/me` | Auth | — | `200 AuthUser` | Returns `401` if unauthenticated |

### 5.2 Books & Physical Copies (`src/services/bookApi.ts`)
| Method | Endpoint | Roles | Query / Request Body | Response | Validation / Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/books` | Auth | Query: `search, category, availability (ALL\|AVAILABLE\|WAITLIST), sortBy, sortDir, page, size` | `200 PageResponse<Book>` | Computed `totalCopies`, `availableCopies`, `waitingQueueCount` |
| `GET` | `/admin/books` | `ADMIN` | Query: `search, category, status, sortBy, sortDir, page, size` | `200 PageResponse<Book>` | Full inventory view including zero-copy titles |
| `GET` | `/books/{id}` | Auth | — | `200 Book` | Includes nested `copies: BookCopy[]` |
| `POST` | `/admin/books` | `ADMIN` | `{ title, author, isbn, category, publisher, publicationYear, edition, language, description, shelfLocation, coverImageUrl?, initialCopies }` | `201 Book` | Unique ISBN (`409`); `initialCopies >= 1`; auto-generates `BookCopy` rows |
| `PUT` | `/admin/books/{id}` | `ADMIN` | Partial book metadata (excluding `id`, `copies`, counts) | `200 Book` | Unique ISBN check on update (`409`) |
| `DELETE` | `/admin/books/{id}` | `ADMIN` | — | `204 No Content` | Reject with `409` if any copy is currently `ISSUED` or `RESERVED` |
| `POST` | `/admin/books/{bookId}/copies` | `ADMIN` | `{ accessionNumber, condition, shelfLocation }` | `201 BookCopy` | Unique `accessionNumber` (`409`); appends `BookConditionHistory` |
| `PUT` | `/admin/books/copies/{copyId}` | `ADMIN` | `{ condition?, status?, shelfLocation? }` | `200 BookCopy` | Appends `BookConditionHistory`; blocks marking `DAMAGED` copy as `AVAILABLE` if policy forbids |

### 5.3 Students (`src/services/studentApi.ts`)
| Method | Endpoint | Roles | Query / Request Body | Response | Validation / Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/admin/students` | `ADMIN` | Query: `search, department, status, overdueRisk, page, size` | `200 PageResponse<Student>` | Includes computed `activeLoansCount`, `totalBorrowedCount`, `pendingFinesAmount`, `overdueRisk` |
| `GET` | `/admin/students/{id}` | `ADMIN` | — | `200 StudentDetailResponse` (`{ student, activeLoans, borrowingHistory, fines, reservations }`) | `404` if unknown student |
| `POST` | `/admin/students` | `ADMIN` | `{ studentId, fullName, email, department, programme?, course, semester, academicYear?, admissionYear?, phone, address? }` | `201 Student` | Unique `studentId`/`email` (`409`); Indian phone/PIN validation |
| `PUT` | `/admin/students/{id}` | `ADMIN` | Partial student profile + `accountStatus` | `200 Student` | Validates status (`ACTIVE\|SUSPENDED\|GRADUATED`) |
| `GET` | `/student/me/profile` | `STUDENT` | — | `200 Student` | Derived from JWT principal |
| `PUT` | `/student/me/profile` | `STUDENT` | `{ fullName, department, course, semester, phone, programme?, academicYear?, admissionYear?, address? }` | `200 Student` | Cannot self-modify `studentId`, `email`, or `accountStatus` |
| `GET` | `/student/me/loans` | `STUDENT` | — | `200 Loan[]` | Current and recent loans for authenticated student |
| `GET` | `/student/me/history` | `STUDENT` | — | `200 { loans: Loan[], seatBookings: SeatBooking[] }` | Full borrowing & seat history |

> **Note on `studentApi.getMyDashboard()`:** Aggregates `/student/me/profile`, `/student/me/loans`, `/student/me/reservations`, `/student/me/fines`, `/student/me/seat-bookings`, `/student/collections`, `/occupancy/overview`, and `/policies` in parallel.

### 5.4 Loans & Book Circulation (`src/services/loanApi.ts`)
| Method | Endpoint | Roles | Query / Request Body | Response | Validation / Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/admin/loans` | `ADMIN` | Query: `search, status, page, size` | `200 PageResponse<Loan>` | Includes overdue flag & `fineAmount` |
| `POST` | `/admin/loans/issue` | `ADMIN` | `{ studentInternalId, copyId, customDueDate? }` | `201 Loan` | Transactional: checks student `ACTIVE`, `activeLoans < policy.maxBorrowLimit`, copy `status == AVAILABLE` & `condition != DAMAGED`; locks copy (`PESSIMISTIC_WRITE`) |
| `POST` | `/admin/loans/{loanId}/return` | `ADMIN` | `{ returnCondition, damageNotes? }` | `200 ReturnBookResult` (`{ loan, generatedFine?, allocatedReservation?, maintenanceRecord? }`) | Transactional: computes INR fine via `BigDecimal` if overdue past grace period; if `DAMAGED`, marks copy `UNDER_MAINTENANCE` and creates `MaintenanceRecord`; else checks earliest `WAITING` FIFO reservation and promotes to `READY_FOR_PICKUP` (setting `pickupExpiresAt = now + policy.reservationPickupHours`) or returns copy to `AVAILABLE` |

### 5.5 Reservations & FIFO Queue (`src/services/reservationApi.ts`)
| Method | Endpoint | Roles | Query / Request Body | Response | Validation / Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/admin/reservations` | `ADMIN` | Query: `search, status` | `200 Reservation[]` | Ordered with computed 1-based FIFO `queuePosition` per book |
| `GET` | `/student/me/reservations` | `STUDENT` | — | `200 Reservation[]` | Authenticated student's reservations with live `queuePosition` |
| `POST` | `/reservations` | `STUDENT` | `{ bookId }` | `201 Reservation` | Rejects (`409`) if student already has `WAITING`/`READY_FOR_PICKUP` reservation or active loan for same book, or if available copies exist (`409`) |
| `DELETE` | `/reservations/{reservationId}` | `STUDENT`, `ADMIN` | — | `204 No Content` | Ownership check for `STUDENT`; if `READY_FOR_PICKUP`, re-allocates copy to next FIFO waiter or marks copy `AVAILABLE` |
| `POST` | `/admin/reservations/{reservationId}/fulfill` | `ADMIN` | — | `200 Loan` | Converts `READY_FOR_PICKUP` reservation into an active `Loan` transactionally |
| `POST` | `/admin/reservations/{reservationId}/expire` | `ADMIN` | — | `204 No Content` | Expires uncollected `READY_FOR_PICKUP` reservation and promotes next FIFO student |

### 5.6 Study Seats & Seat Bookings (`src/services/seatApi.ts`)
| Method | Endpoint | Roles | Query / Request Body | Response | Validation / Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/study-seats` | Auth | — | `200 StudySeat[]` | All seats with floor/zone metadata |
| `GET` | `/admin/study-seats` | `ADMIN` | — | `200 StudySeat[]` | Admin view including `OUT_OF_SERVICE` seats |
| `GET` | `/study-seats/availability` | Auth | Query: `date (YYYY-MM-DD), startTime (HH:mm), endTime (HH:mm), zone?` | `200 SeatAvailabilityItem[]` | Evaluates half-open `[startTime, endTime)` overlap against active (`CONFIRMED`, `CHECKED_IN`) bookings |
| `POST` | `/admin/study-seats` | `ADMIN` | `{ seatCode, floorId, floor, zoneId, zone, seatType, hasPowerOutlet, isQuietZone, status? }` | `201 StudySeat` | Unique `seatCode` (`409`) |
| `PUT` | `/admin/study-seats/{id}` | `ADMIN` | Partial `StudySeat` fields | `200 StudySeat` | Validates status transitions |
| `GET` | `/admin/study-seats/bookings` | `ADMIN` | Query: `date, status` | `200 SeatBooking[]` | All bookings filtered by date/status |
| `GET` | `/student/me/seat-bookings` | `STUDENT` | — | `200 SeatBooking[]` | Authenticated student's seat bookings |
| `POST` | `/seat-bookings` | `STUDENT` | `{ seatId, bookingDate, startTime, endTime }` | `201 SeatBooking` | Enforces: seat operational, `endTime > startTime`, no overlapping booking on same seat/date (`409`), student daily booking count `< policy.dailySeatBookingLimit` (`409`) |
| `POST` | `/seat-bookings/{bookingId}/check-in` | `STUDENT`, `ADMIN` | — | `200 SeatBooking` | Ownership check for `STUDENT`; creates `SeatCheckIn` record; transitions booking to `CHECKED_IN` and seat to `OCCUPIED` |
| `POST` | `/seat-bookings/{bookingId}/check-out` | `STUDENT`, `ADMIN` | — | `200 SeatBooking` | Ownership check for `STUDENT`; stamps `checkedOutAt` on `SeatCheckIn`; transitions booking to `COMPLETED` and releases seat to `AVAILABLE` (or `RESERVED` if next slot active) |
| `DELETE` | `/seat-bookings/{bookingId}` | `STUDENT`, `ADMIN` | — | `204 No Content` | Ownership check for `STUDENT`; marks booking `CANCELLED` |

### 5.7 Live Library Occupancy Map (`src/services/occupancyApi.ts`)
| Method | Endpoint | Roles | Request Body | Response | Validation / Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/occupancy/overview` | Auth | — | `200 OccupancyOverview` | Distinct counts: `availableSeats`, `reservedSeats`, `occupiedSeats` (verified check-ins only), `unavailableSeats`, `overallOccupancyPercentage`, `floors[]`, `zones[]`, `quietZones[]` |
| `GET` | `/occupancy/floors` | Auth | — | `200 BuildingFloor[]` | Ordered by `levelNumber ASC` |
| `GET` | `/occupancy/floors/{floorId}/zones` | Auth | — | `200 ZoneOccupancyMetric[]` | Per-zone seat & occupancy breakdown |
| `GET` | `/occupancy/floors/{floorId}/seats` | Auth | — | `200 StudySeat[]` | Real-time seat statuses for floor |
| `GET` | `/occupancy/peak-hours` | Auth | — | `200 PeakHourMetric[]` | Hourly occupancy trend (IST hours) |
| `POST` | `/admin/occupancy/floors` | `ADMIN` | `{ buildingName?, floorName, levelNumber, description }` | `201 BuildingFloor` | Unique `(buildingName, levelNumber)` (`409`) |
| `POST` | `/admin/occupancy/floors/{floorId}/zones` | `ADMIN` | `{ floorId, name, category, isQuietZone }` | `201 LibraryZone` | Valid `floorId` (`404`); unique zone name per floor (`409`) |

### 5.8 Academic Structure, Faculty Portal & Course Reading Collections (`src/services/academicApi.ts`, `src/services/facultyApi.ts`)
| Method | Endpoint | Roles | Query / Request Body | Response | Validation / Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/admin/departments` | `ADMIN` | — | `200 Department[]` | Institutional departments |
| `POST` | `/admin/departments` | `ADMIN` | `{ code, name, headOfDepartment? }` | `201 Department` | Unique `code` & `name` (`409`) |
| `GET` | `/admin/programmes` | `ADMIN` | — | `200 DegreeProgramme[]` | Indian degree programmes (`B.Tech`, `M.Sc.`, etc.) |
| `POST` | `/admin/programmes` | `ADMIN` | `{ code, name, departmentId, totalSemesters, isCustom? }` | `201 DegreeProgramme` | `totalSemesters` between 1 and 12 |
| `GET` | `/admin/courses` | `ADMIN` | Query: `departmentId, programmeId, semester` | `200 Course[]` | Academic courses |
| `POST` | `/admin/courses` | `ADMIN` | `{ code, title, departmentId, programmeId, semester, academicYear, assignedFacultyId? }` | `201 Course` | Unique `code` per `academicYear` |
| `PUT` | `/admin/courses/{courseId}/faculty` | `ADMIN` | `{ facultyId }` | `200 Course` | Validates `facultyId` exists |
| `GET` | `/admin/subjects` | `ADMIN` | — | `200 Subject[]` | Course subjects |
| `POST` | `/admin/subjects` | `ADMIN` | `{ code, name, courseId, semester, assignedFacultyId? }` | `201 Subject` | Valid `courseId` |
| `GET` | `/admin/faculty` | `ADMIN` | — | `200 Faculty[]` | Faculty directory |
| `POST` | `/admin/faculty` | `ADMIN` | `{ facultyId, fullName, email, department, designation, phone }` | `201 Faculty` | Unique `facultyId`/`email` (`409`); Indian phone `+91` |
| `GET` | `/admin/collections` | `ADMIN` | — | `200 ReadingCollection[]` | All reading collections (Draft + Published) |
| `GET` | `/faculty/me` | `FACULTY` | — | `200 Faculty` | Authenticated faculty profile |
| `GET` | `/faculty/courses` | `FACULTY` | — | `200 Course[]` | Courses assigned to authenticated faculty |
| `GET` | `/faculty/collections` | `FACULTY` | — | `200 ReadingCollection[]` | Collections owned by authenticated faculty |
| `POST` | `/faculty/collections` | `FACULTY` | `{ title, courseId, subjectName, semester, academicYear, description, status? }` | `201 ReadingCollection` | Verifies faculty is assigned to `courseId` |
| `PUT` | `/faculty/collections/{id}` | `FACULTY` | Partial `{ title, subjectName, semester, academicYear, description, status }` | `200 ReadingCollection` | Ownership check (`403`) |
| `DELETE` | `/faculty/collections/{id}` | `FACULTY` | — | `204 No Content` | Ownership check (`403`) |
| `POST` | `/faculty/collections/{collectionId}/books` | `FACULTY` | `{ bookId, category, facultyNotes? }` | `200 ReadingCollection` | Prevents duplicate `bookId` in same collection (`409`) |
| `DELETE` | `/faculty/collections/{collectionId}/books/{itemId}` | `FACULTY` | — | `200 ReadingCollection` | Ownership check (`403`) |
| `GET` | `/student/collections` | `STUDENT` | Query: `search, department, semester, academicYear` | `200 ReadingCollection[]` | Returns **ONLY** `status == PUBLISHED` collections |
| `GET` | `/student/collections/{id}` | `STUDENT` | — | `200 ReadingCollection` | Rejects `DRAFT` collections (`404`/`403`) |
| `GET` | `/student/collections/{id}/books` | `STUDENT` | — | `200 ReadingCollectionItem[]` | Enriched with live `availableCopies` & `totalCopies` |

### 5.9 Fines & Manual INR Payment Tracking (`src/services/fineApi.ts`, `src/services/paymentApi.ts`)
| Method | Endpoint | Roles | Query / Request Body | Response | Validation / Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/admin/fines` | `ADMIN` | Query: `search, status` | `200 Fine[]` | Includes nested `payments: FinePayment[]` |
| `GET` | `/student/me/fines` | `STUDENT` | — | `200 Fine[]` | Authenticated student's fines only |
| `POST` | `/admin/fines/{fineId}/pay` | `ADMIN` | — | `200 Fine` | Quick full-settlement endpoint (legacy convenience; prefer `POST /admin/payments`) |
| `POST` | `/admin/fines/{fineId}/waive` | `ADMIN` | `{ reason }` | `200 Fine` | `reason.length >= 5`; sets remaining pending balance to `0.00`, status `WAIVED`, logs admin user + audit entry |
| `GET` | `/admin/payments` | `ADMIN` | Query: `search` | `200 FinePayment[]` | All recorded payment receipts |
| `POST` | `/admin/payments` | `ADMIN` | `{ fineId, amountPaid, paymentMethod, transactionReference, notes? }` | `201 { fine: Fine, payment: FinePayment }` | Transactional `BigDecimal`: `amountPaid > 0`, `amountPaid <= fine.pendingAmount` (`409`), valid `paymentMethod` (`UPI\|CASH\|NEFT\|IMPS\|BANK_TRANSFER\|OTHER`), `transactionReference.length >= 3`; generates unique `receiptNumber` (`RCPT-YYYY-XXXXXX`); sets fine to `PARTIALLY_PAID` or `PAID`. **Never applies GST. Never collects UPI PIN/OTP.** |
| `GET` | `/student/me/payments` | `STUDENT` | — | `200 FinePayment[]` | Authenticated student's payment receipts |

### 5.10 Book Maintenance (`src/services/maintenanceApi.ts`)
| Method | Endpoint | Roles | Query / Request Body | Response | Validation / Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/admin/maintenance` | `ADMIN` | Query: `search, status` | `200 MaintenanceRecord[]` | Ordered by `reportedDate DESC` |
| `POST` | `/admin/maintenance` | `ADMIN` | `{ copyId, issueType, description, initialStatus, repairCostInr? }` | `201 MaintenanceRecord` | Updates copy status (`UNDER_MAINTENANCE`/`LOST`/`REMOVED`); `repairCostInr >= 0` (`BigDecimal`) |
| `PUT` | `/admin/maintenance/{id}` | `ADMIN` | `{ status, resolution?, repairCostInr?, restoreCopyCondition?, restoreAvailability? }` | `200 MaintenanceRecord` | If `restoreAvailability == true` & `status == REPAIRED`, restores copy to `AVAILABLE` and logs `BookConditionHistory` |

### 5.11 Library Policies & Administrators (`src/services/policyApi.ts`)
| Method | Endpoint | Roles | Request Body | Response | Validation / Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/policies` | Auth (`ADMIN`, `FACULTY`, `STUDENT`) | — | `200 LibraryPolicy` | Read-only institutional settings (fine rate, borrow limits, hours, holidays) |
| `GET` | `/admin/settings/policies` | `ADMIN` | — | `200 LibraryPolicy` | Admin settings view |
| `PUT` | `/admin/settings/policies` | `ADMIN` | Partial `LibraryPolicy` (excluding `currencyCode`, `updatedAt`, `updatedBy`) | `200 LibraryPolicy` | `currencyCode` locked to `INR`; `finePerOverdueDay >= 0`; `maxBorrowLimit >= 1`; logs `AuditLog` |
| `GET` | `/admin/settings/administrators` | `ADMIN` | — | `200 AdminAccount[]` | Never returns password hashes |
| `POST` | `/admin/settings/administrators` | `ADMIN` | `{ fullName, email, staffTitle, phone?, password }` | `201 AdminAccount` | Unique `email` (`409`); bcrypt hash (`>= 8` chars); Indian phone if provided |

### 5.12 Dashboard & Analytics Reports (`src/services/reportApi.ts`)
| Method | Endpoint | Roles | Query Parameters | Response | Implementation Note |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/admin/dashboard` | `ADMIN` | — | `200 AdminDashboardData` | Recommend Spring `JdbcTemplate` aggregate queries for low latency |
| `GET` | `/admin/reports/summary` | `ADMIN` | `category, department, semester, paymentStatus, fromDate (YYYY-MM-DD), toDate (YYYY-MM-DD)` | `200 ReportsBundle` | Use `JdbcTemplate` parameterized SQL for monthly, department, semester, occupancy, fine, and maintenance summaries |

### 5.13 ORA Intelligent Library Assistant (`src/services/assistantApi.ts`)
| Method | Endpoint | Roles | Request Body | Response | Security / Grounding Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/assistant/status` | Auth | — | `200 OraAssistantStatus` | `{ available, model, supportedLanguages, mode }` |
| `POST` | `/assistant/chat` | Auth | `{ conversationId?, message, language?, currentRoute? }` | `200 OraChatResponse` | Backend derives `userId` & `role` from JWT, runs authorized read tools, calls Gemini server-side, stores user + assistant messages, returns `pendingAction` (never auto-mutates DB without confirmation) |
| `GET` | `/assistant/conversations` | Auth | — | `200 OraConversationSummary[]` | Strictly filtered by `user_id == jwtUserId` |
| `GET` | `/assistant/conversations/{conversationId}` | Auth | — | `200 OraConversation` | Ownership check (`403` if another user's conversation) |
| `DELETE` | `/assistant/conversations/{conversationId}` | Auth | — | `204 No Content` | Ownership check (`403`) |
| `POST` | `/assistant/conversations/{conversationId}/clear` | Auth | — | `204 No Content` | Ownership check (`403`); deletes messages in conversation |
| `POST` | `/assistant/actions/confirm` | Auth | `{ conversationId, messageId, actionId, decision: 'CONFIRM' \| 'CANCEL' }` | `200 OraConfirmActionResponse` | Re-validates user role, ownership, expiry, and current DB state before executing action via domain services |
| `POST` | `/assistant/messages/{messageId}/feedback` | Auth | `{ rating: 'HELPFUL' \| 'NOT_HELPFUL' }` | `204 No Content` | Ownership check via message's conversation |

---

## 6. PostgreSQL Database Schema & Entity-Relationship Mapping

All 28 domain entities required for READORA India Edition + ORA are mapped below.
- **Primary Keys:** `VARCHAR(64)` (or `UUID` mapped cleanly to string IDs in JSON DTOs).
- **Monetary Columns:** `NUMERIC(12, 2)` (Java `BigDecimal`, `RoundingMode.HALF_UP`, INR only).
- **Timestamps:** `TIMESTAMPTZ` (stored in UTC, converted to `Asia/Kolkata` in business logic/display).
- **Dates:** `DATE` (`YYYY-MM-DD`).

### Entity Summary & Relationships
```text
users (1) ──┬── (0..1) admins
            ├── (0..1) faculty ──── (M..1) departments
            └── (0..1) students ─── (M..1) departments / degree_programmes

departments (1) ──< degree_programmes (1) ──< courses (1) ──< subjects
courses (1) ──< reading_collections (1) ──< reading_collection_items >── (1) books

books (1) ──< book_copies (1) ──┬──< loans (1) ──< fines (1) ──< fine_payments
                                ├──< maintenance_records
                                └──< book_condition_history
books (1) ──< reservations >── (1) students

building_floors (1) ──< library_zones (1) ──< study_seats (1) ──< seat_bookings (1) ──< seat_check_ins
building_floors / library_zones ──< occupancy_records (periodic snapshots for peak-hour analytics)

users (1) ──< assistant_conversations (1) ──< assistant_messages
users (1) ──< audit_logs
library_policies (singleton institutional configuration table)
```

### Detailed Table Definitions (28 Entities)

| # | Entity / Table | Key Columns & PostgreSQL Types | Constraints & Indexes |
| :-: | :--- | :--- | :--- |
| 1 | **`users`** (`User`) | `id PK`, `email VARCHAR(255) NOT NULL`, `password_hash VARCHAR(255) NOT NULL`, `full_name VARCHAR(150) NOT NULL`, `role VARCHAR(20) NOT NULL`, `phone VARCHAR(20)`, `account_status VARCHAR(20) NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL` | `UNIQUE(LOWER(email))`; `CHECK (role IN ('ADMIN','FACULTY','STUDENT'))`; `CHECK (account_status IN ('ACTIVE','SUSPENDED','GRADUATED'))` |
| 2 | **`admins`** (`Admin`) | `id PK`, `user_id FK -> users(id) NOT NULL`, `staff_title VARCHAR(120) NOT NULL`, `active BOOLEAN NOT NULL DEFAULT TRUE`, `created_at TIMESTAMPTZ NOT NULL` | `UNIQUE(user_id)` |
| 3 | **`departments`** (`Department`) | `id PK`, `code VARCHAR(20) NOT NULL`, `name VARCHAR(150) NOT NULL`, `head_of_department VARCHAR(150)`, `created_at TIMESTAMPTZ NOT NULL` | `UNIQUE(code)`, `UNIQUE(name)` |
| 4 | **`degree_programmes`** (`DegreeProgramme`) | `id PK`, `code VARCHAR(30) NOT NULL`, `name VARCHAR(150) NOT NULL`, `department_id FK -> departments(id) NOT NULL`, `total_semesters SMALLINT NOT NULL`, `is_custom BOOLEAN NOT NULL DEFAULT FALSE` | `UNIQUE(code, department_id)`; `CHECK (total_semesters BETWEEN 1 AND 12)` |
| 5 | **`faculty`** (`Faculty`) | `id PK`, `user_id FK -> users(id) NOT NULL`, `faculty_id VARCHAR(40) NOT NULL`, `department_id FK -> departments(id) NOT NULL`, `designation VARCHAR(100) NOT NULL`, `status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'` | `UNIQUE(user_id)`, `UNIQUE(faculty_id)`; `IDX(department_id)` |
| 6 | **`students`** (`Student`) | `id PK`, `user_id FK -> users(id) NOT NULL`, `student_id VARCHAR(40) NOT NULL`, `department_id FK -> departments(id) NOT NULL`, `programme_id FK -> degree_programmes(id)`, `course_name VARCHAR(150) NOT NULL`, `semester SMALLINT NOT NULL`, `academic_year VARCHAR(12) NOT NULL`, `admission_year SMALLINT NOT NULL`, `house_building VARCHAR(150)`, `street VARCHAR(150)`, `area VARCHAR(120)`, `city VARCHAR(100)`, `district VARCHAR(100)`, `state_ut VARCHAR(80)`, `pin_code CHAR(6)`, `country VARCHAR(40) NOT NULL DEFAULT 'India'`, `enrolled_at DATE NOT NULL` | `UNIQUE(user_id)`, `UNIQUE(student_id)`; `CHECK (semester BETWEEN 1 AND 10)`; `CHECK (pin_code ~ '^[1-9][0-9]{5}$')`; `IDX(department_id, semester)` |
| 7 | **`courses`** (`Course`) | `id PK`, `code VARCHAR(30) NOT NULL`, `title VARCHAR(200) NOT NULL`, `department_id FK -> departments(id) NOT NULL`, `programme_id FK -> degree_programmes(id) NOT NULL`, `semester SMALLINT NOT NULL`, `academic_year VARCHAR(12) NOT NULL`, `assigned_faculty_id FK -> faculty(id)` | `UNIQUE(code, academic_year)`; `IDX(assigned_faculty_id)`, `IDX(department_id, semester)` |
| 8 | **`subjects`** (`Subject`) | `id PK`, `code VARCHAR(30) NOT NULL`, `name VARCHAR(200) NOT NULL`, `course_id FK -> courses(id) NOT NULL`, `semester SMALLINT NOT NULL`, `assigned_faculty_id FK -> faculty(id)` | `UNIQUE(code, course_id)`; `IDX(course_id)` |
| 9 | **`books`** (`Book`) | `id PK`, `title VARCHAR(300) NOT NULL`, `author VARCHAR(250) NOT NULL`, `isbn VARCHAR(32) NOT NULL`, `category VARCHAR(100) NOT NULL`, `publisher VARCHAR(180) NOT NULL`, `publication_year SMALLINT NOT NULL`, `edition VARCHAR(50)`, `language VARCHAR(60) NOT NULL DEFAULT 'English'`, `description TEXT`, `shelf_location VARCHAR(100) NOT NULL`, `cover_image_url TEXT`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL` | `UNIQUE(isbn)`; `IDX(category)`; GIN trigram/FTS index on `(title, author, isbn)` |
| 10 | **`book_copies`** (`BookCopy`) | `id PK`, `book_id FK -> books(id) NOT NULL`, `accession_number VARCHAR(60) NOT NULL`, `condition VARCHAR(20) NOT NULL`, `status VARCHAR(25) NOT NULL`, `shelf_location VARCHAR(100) NOT NULL`, `acquired_date DATE NOT NULL`, `last_inspected_at TIMESTAMPTZ` | `UNIQUE(accession_number)`; `CHECK (condition IN ('NEW','GOOD','WORN','DAMAGED'))`; `CHECK (status IN ('AVAILABLE','ISSUED','RESERVED','UNDER_MAINTENANCE','LOST','REMOVED'))`; `IDX(book_id, status)` |
| 11 | **`loans`** (`Loan`) | `id PK`, `book_id FK -> books(id) NOT NULL`, `copy_id FK -> book_copies(id) NOT NULL`, `student_id FK -> students(id) NOT NULL`, `issued_by_admin_id FK -> admins(id)`, `issue_date DATE NOT NULL`, `due_date DATE NOT NULL`, `return_date DATE`, `status VARCHAR(20) NOT NULL`, `renewal_count SMALLINT NOT NULL DEFAULT 0`, `return_condition VARCHAR(20)`, `created_at TIMESTAMPTZ NOT NULL` | `CHECK (status IN ('ACTIVE','OVERDUE','RETURNED'))`; **Partial unique index:** `UNIQUE(copy_id) WHERE status IN ('ACTIVE','OVERDUE')` (prevents double-issuing same copy); `IDX(student_id, status)`, `IDX(due_date)` |
| 12 | **`reservations`** (`Reservation`) | `id PK`, `book_id FK -> books(id) NOT NULL`, `student_id FK -> students(id) NOT NULL`, `allocated_copy_id FK -> book_copies(id)`, `status VARCHAR(25) NOT NULL`, `reserved_at TIMESTAMPTZ NOT NULL`, `notified_at TIMESTAMPTZ`, `pickup_expires_at TIMESTAMPTZ`, `fulfilled_at TIMESTAMPTZ`, `cancelled_at TIMESTAMPTZ` | `CHECK (status IN ('WAITING','READY_FOR_PICKUP','FULFILLED','CANCELLED','EXPIRED'))`; **Partial unique index:** `UNIQUE(book_id, student_id) WHERE status IN ('WAITING','READY_FOR_PICKUP')`; `IDX(book_id, status, reserved_at ASC)` for FIFO ordering |
| 13 | **`building_floors`** (`BuildingFloor`) | `id PK`, `building_name VARCHAR(150) NOT NULL`, `floor_name VARCHAR(120) NOT NULL`, `level_number SMALLINT NOT NULL`, `description TEXT`, `created_at TIMESTAMPTZ NOT NULL` | `UNIQUE(building_name, level_number)` |
| 14 | **`library_zones`** (`LibraryZone`) | `id PK`, `floor_id FK -> building_floors(id) NOT NULL`, `name VARCHAR(120) NOT NULL`, `category VARCHAR(30) NOT NULL`, `is_quiet_zone BOOLEAN NOT NULL DEFAULT FALSE` | `UNIQUE(floor_id, name)`; `CHECK (category IN ('QUIET_STUDY','GROUP_DISCUSSION','COMPUTER_LAB','REFERENCE_READING','RESEARCH_CARREL'))` |
| 15 | **`study_seats`** (`StudySeat`) | `id PK`, `seat_code VARCHAR(40) NOT NULL`, `floor_id FK -> building_floors(id) NOT NULL`, `zone_id FK -> library_zones(id) NOT NULL`, `seat_type VARCHAR(30) NOT NULL`, `has_power_outlet BOOLEAN NOT NULL DEFAULT FALSE`, `is_quiet_zone BOOLEAN NOT NULL DEFAULT FALSE`, `status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE'` | `UNIQUE(seat_code)`; `CHECK (seat_type IN ('INDIVIDUAL_CARREL','QUIET_DESK','GROUP_TABLE','COMPUTER_STATION'))`; `CHECK (status IN ('AVAILABLE','RESERVED','OCCUPIED','OUT_OF_SERVICE'))`; `IDX(floor_id, zone_id, status)` |
| 16 | **`seat_bookings`** (`SeatBooking`) | `id PK`, `seat_id FK -> study_seats(id) NOT NULL`, `student_id FK -> students(id) NOT NULL`, `booking_date DATE NOT NULL`, `start_time TIME NOT NULL`, `end_time TIME NOT NULL`, `status VARCHAR(20) NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`, `cancelled_at TIMESTAMPTZ` | `CHECK (end_time > start_time)`; `CHECK (status IN ('CONFIRMED','CHECKED_IN','COMPLETED','CANCELLED','NO_SHOW'))`; `IDX(seat_id, booking_date, status)`, `IDX(student_id, booking_date)`; recommend PostgreSQL `EXCLUDE USING gist` constraint preventing overlapping `[start_time, end_time)` on same `(seat_id, booking_date)` where `status IN ('CONFIRMED','CHECKED_IN')` |
| 17 | **`seat_check_ins`** (`SeatCheckIn`) | `id PK`, `booking_id FK -> seat_bookings(id) NOT NULL`, `seat_id FK -> study_seats(id) NOT NULL`, `student_id FK -> students(id) NOT NULL`, `checked_in_at TIMESTAMPTZ NOT NULL`, `checked_out_at TIMESTAMPTZ`, `verified_by_user_id FK -> users(id)` | `UNIQUE(booking_id)`; `IDX(seat_id, checked_out_at)` |
| 18 | **`occupancy_records`** (`OccupancyRecord`) | `id PK`, `floor_id FK -> building_floors(id) NOT NULL`, `zone_id FK -> library_zones(id)`, `recorded_at TIMESTAMPTZ NOT NULL`, `total_seats INT NOT NULL`, `available_seats INT NOT NULL`, `reserved_seats INT NOT NULL`, `occupied_seats INT NOT NULL`, `unavailable_seats INT NOT NULL`, `occupancy_percentage SMALLINT NOT NULL` | `IDX(recorded_at DESC)`, `IDX(floor_id, recorded_at DESC)` — powers `/occupancy/peak-hours` and historical utilization reports |
| 19 | **`fines`** (`Fine`) | `id PK`, `loan_id FK -> loans(id) NOT NULL`, `student_id FK -> students(id) NOT NULL`, `overdue_days INT NOT NULL`, `daily_rate NUMERIC(12,2) NOT NULL`, `amount NUMERIC(12,2) NOT NULL`, `paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00`, `pending_amount NUMERIC(12,2) NOT NULL`, `currency_code CHAR(3) NOT NULL DEFAULT 'INR'`, `status VARCHAR(20) NOT NULL`, `issued_date DATE NOT NULL`, `settled_date DATE`, `settled_by VARCHAR(150)`, `waiver_reason TEXT` | `UNIQUE(loan_id)`; `CHECK (currency_code = 'INR')`; `CHECK (amount >= 0 AND paid_amount >= 0 AND pending_amount >= 0)`; `CHECK (status IN ('PENDING','PARTIALLY_PAID','PAID','WAIVED'))`; `IDX(student_id, status)` |
| 20 | **`fine_payments`** (`FinePayment`) | `id PK`, `receipt_number VARCHAR(50) NOT NULL`, `fine_id FK -> fines(id) NOT NULL`, `student_id FK -> students(id) NOT NULL`, `amount_paid NUMERIC(12,2) NOT NULL`, `pending_amount_after NUMERIC(12,2) NOT NULL`, `currency_code CHAR(3) NOT NULL DEFAULT 'INR'`, `payment_method VARCHAR(25) NOT NULL`, `transaction_reference VARCHAR(120) NOT NULL`, `payment_date TIMESTAMPTZ NOT NULL`, `recorded_by_admin_id FK -> admins(id) NOT NULL`, `notes TEXT` | `UNIQUE(receipt_number)`; `CHECK (amount_paid > 0)`; `CHECK (currency_code = 'INR')`; `CHECK (payment_method IN ('UPI','CASH','NEFT','IMPS','BANK_TRANSFER','OTHER'))`; `IDX(fine_id)`, `IDX(student_id, payment_date DESC)` |
| 21 | **`maintenance_records`** (`MaintenanceRecord`) | `id PK`, `copy_id FK -> book_copies(id) NOT NULL`, `book_id FK -> books(id) NOT NULL`, `issue_type VARCHAR(30) NOT NULL`, `description TEXT NOT NULL`, `status VARCHAR(25) NOT NULL`, `repair_cost_inr NUMERIC(12,2)`, `reported_by_admin_id FK -> admins(id) NOT NULL`, `reported_date DATE NOT NULL`, `resolved_date DATE`, `resolution TEXT` | `CHECK (issue_type IN ('TORN_PAGES','SPINE_DAMAGE','WATER_DAMAGE','MISSING_PAGES','LOST_COPY','OTHER'))`; `CHECK (status IN ('UNDER_REPAIR','AWAITING_INSPECTION','REPAIRED','LOST','REMOVED'))`; `IDX(copy_id)`, `IDX(status)` |
| 22 | **`book_condition_history`** (`BookConditionHistory`) | `id PK`, `copy_id FK -> book_copies(id) NOT NULL`, `previous_condition VARCHAR(20)`, `new_condition VARCHAR(20) NOT NULL`, `previous_status VARCHAR(25)`, `new_status VARCHAR(25) NOT NULL`, `changed_by_user_id FK -> users(id)`, `notes TEXT`, `changed_at TIMESTAMPTZ NOT NULL` | `IDX(copy_id, changed_at DESC)` |
| 23 | **`reading_collections`** (`ReadingCollection`) | `id PK`, `title VARCHAR(200) NOT NULL`, `course_id FK -> courses(id) NOT NULL`, `department_id FK -> departments(id) NOT NULL`, `subject_name VARCHAR(180) NOT NULL`, `semester SMALLINT NOT NULL`, `academic_year VARCHAR(12) NOT NULL`, `faculty_id FK -> faculty(id) NOT NULL`, `description TEXT`, `status VARCHAR(20) NOT NULL DEFAULT 'DRAFT'`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL` | `CHECK (status IN ('DRAFT','PUBLISHED'))`; `IDX(faculty_id)`, `IDX(status, department_id, semester, academic_year)` |
| 24 | **`reading_collection_items`** (`ReadingCollectionItem`) | `id PK`, `collection_id FK -> reading_collections(id) ON DELETE CASCADE NOT NULL`, `book_id FK -> books(id) NOT NULL`, `category VARCHAR(30) NOT NULL`, `faculty_notes TEXT`, `added_at TIMESTAMPTZ NOT NULL` | `UNIQUE(collection_id, book_id)`; `CHECK (category IN ('REQUIRED_READING','RECOMMENDED_READING','REFERENCE_MATERIAL','ADDITIONAL_READING'))`; `IDX(collection_id)` |
| 25 | **`library_policies`** (`LibraryPolicy`) | `id SMALLINT PK DEFAULT 1`, `university_name VARCHAR(200) NOT NULL`, `library_name VARCHAR(200) NOT NULL`, `building_name VARCHAR(150) NOT NULL`, `academic_year VARCHAR(12) NOT NULL`, `standard_borrow_days SMALLINT NOT NULL`, `fine_per_overdue_day NUMERIC(12,2) NOT NULL`, `grace_period_days SMALLINT NOT NULL DEFAULT 0`, `max_borrow_limit SMALLINT NOT NULL`, `max_renewals SMALLINT NOT NULL`, `reservation_pickup_hours SMALLINT NOT NULL`, `seat_booking_duration_minutes SMALLINT NOT NULL`, `daily_seat_booking_limit SMALLINT NOT NULL`, `opening_time TIME NOT NULL`, `closing_time TIME NOT NULL`, `weekly_holidays TEXT[] NOT NULL`, `academic_vacation_periods TEXT`, `auto_adjust_due_date_for_holidays BOOLEAN NOT NULL DEFAULT FALSE`, `currency_code CHAR(3) NOT NULL DEFAULT 'INR'`, `updated_at TIMESTAMPTZ NOT NULL`, `updated_by VARCHAR(150) NOT NULL` | `CHECK (id = 1)` (singleton row); `CHECK (currency_code = 'INR')`; `CHECK (fine_per_overdue_day >= 0)` |
| 26 | **`assistant_conversations`** (`AssistantConversation`) | `id PK`, `user_id FK -> users(id) NOT NULL`, `user_role VARCHAR(20) NOT NULL`, `title VARCHAR(180) NOT NULL`, `language VARCHAR(12) NOT NULL DEFAULT 'en'`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL` | `CHECK (language IN ('en','hi','kn','mr'))`; `IDX(user_id, updated_at DESC)` |
| 27 | **`assistant_messages`** (`AssistantMessage`) | `id PK`, `conversation_id FK -> assistant_conversations(id) ON DELETE CASCADE NOT NULL`, `sender VARCHAR(15) NOT NULL`, `content TEXT NOT NULL`, `language VARCHAR(12) NOT NULL`, `structured_cards JSONB`, `pending_action JSONB`, `follow_up_suggestions JSONB`, `tool_calls JSONB`, `feedback VARCHAR(20)`, `created_at TIMESTAMPTZ NOT NULL` | `CHECK (sender IN ('USER','ASSISTANT'))`; `CHECK (feedback IS NULL OR feedback IN ('HELPFUL','NOT_HELPFUL'))`; `IDX(conversation_id, created_at ASC)` |
| 28 | **`audit_logs`** (`AuditLog`) | `id PK`, `actor_user_id FK -> users(id)`, `actor_role VARCHAR(20)`, `action VARCHAR(80) NOT NULL`, `entity_type VARCHAR(60) NOT NULL`, `entity_id VARCHAR(64)`, `details JSONB`, `ip_address VARCHAR(64)`, `created_at TIMESTAMPTZ NOT NULL` | Append-only audit trail for logins, fine payments/waivers, policy edits, loan circulation, ORA confirmed actions; `IDX(entity_type, entity_id)`, `IDX(created_at DESC)` |

---

## 7. India Localization & Financial Precision Rules

1. **Currency:** Exclusively Indian Rupees (`INR`, symbol `₹`, `en-IN` grouping: `₹1,25,000.00`). Never display `$`, `€`, `£`, or foreign currency codes.
2. **Exact Arithmetic:** All fine calculations, partial payments, and report sums MUST use Java `BigDecimal` (`scale = 2`, `RoundingMode.HALF_UP`) backed by PostgreSQL `NUMERIC(12, 2)`. Never use `double`/`float`.
3. **Fine Formula (Configurable):**
   - `overdueDays = max(0, ChronoUnit.DAYS.between(dueDate, returnDateIst))`
   - `eligibleDays = max(0, overdueDays - policy.gracePeriodDays)`
   - `fineAmount = BigDecimal.valueOf(eligibleDays).multiply(policy.finePerOverdueDay)`
   - **No automatic GST** is added to library fines.
   - **Manual payment recording only:** Staff record verified UPI/Cash/NEFT/IMPS/Bank Transfer references. Never integrate or prompt for UPI PIN, OTP, or banking passwords.
4. **Timezone & Calendar:** Default `ZoneId.of("Asia/Kolkata")`. Display dates as `DD-MM-YYYY`, timestamps as `DD-MM-YYYY, hh:mm AM/PM IST`, academic years as `YYYY-YY` (e.g., `2026-27`).
5. **Contact & Address Validation:** Indian mobile `^\+91[6-9]\d{9}$`, 6-digit PIN `^[1-9]\d{5}$`, 28 Indian States + 8 Union Territories.

---

## 8. ORA AI Assistant Backend Integration Requirements

When `VITE_DEMO_MODE=false`, `src/services/assistantApi.ts` sends all ORA traffic directly to Spring Boot (`/api/v1/assistant/**`):

1. **Role & Identity Grounding:** Derive `userId` and `role` strictly from `SecurityContextHolder` (JWT cookie). Never trust client-supplied roles or user IDs.
2. **Authorized Read-Only Tool Registry (Zero LLM SQL):**
   - **Student Tools:** `searchCatalog`, `getMyLoans`, `getMyReservations`, `getMyFines`, `getMySeatBookings`, `getCourseReadingCollections`, `getLiveOccupancy`, `getLibraryPolicy`.
   - **Faculty Tools:** `searchCatalog`, `getMyCourses`, `getMyCollections`, `getLiveOccupancy`, `getLibraryPolicy`.
   - **Admin Tools:** `searchCatalog`, `getAdminDashboardMetrics`, `getOverdueLoans`, `getReservationQueue`, `getLiveOccupancy`, `getFineSummary`, `getMaintenanceQueue`, `getLibraryPolicy`.
3. **Two-Step Confirmed Actions (`POST /assistant/actions/confirm`):**
   - When a user asks ORA to perform a state-changing action (e.g., join reservation queue, book a study seat, check in/out of a seat, cancel reservation/booking, draft a reading collection), `/assistant/chat` returns a `pendingAction` with a short-lived `actionId` stored server-side.
   - Only after explicit user confirmation (`decision = 'CONFIRM'`) does Spring Boot re-authorize the principal, verify business invariants, invoke the transactional domain service, and log an `AuditLog` entry.
4. **Multilingual Support:** Preserve user language (`en`, `hi`, `kn`, `mr`) across prompt instructions and responses.
5. **Resilience & Rate Limiting:** Enforce per-user rate limits (HTTP `429`), keep `GEMINI_API_KEY` server-side only, and handle upstream model `429/503` gracefully without exposing internal stack traces.

---

## 9. Recommended Spring Boot Package & Service Architecture

```text
com.readora.library
├── config/           SecurityConfig, CorsConfig, JwtCookieFilter, TimezoneConfig
├── controller/       AuthController, BookController, StudentController, LoanController,
│                     ReservationController, SeatController, OccupancyController,
│                     AcademicController, FacultyController, FinePaymentController,
│                     MaintenanceController, PolicyController, ReportController,
│                     OraAssistantController
├── service/          AuthService, BookInventoryService, StudentService,
│                     CirculationService, ReservationQueueService, SeatBookingService,
│                     OccupancyAnalyticsService, AcademicStructureService,
│                     ReadingCollectionService, FineBillingService, MaintenanceService,
│                     PolicyService, ReportingJdbcService, OraAssistantService,
│                     OraToolExecutorService, AuditLogService
├── repository/       JPA Repositories (28 entities) + ReportingJdbcRepository
├── entity/           JPA Entities matching Section 6 schema
├── dto/              Request/Response Java Records matching src/types/domain.ts & ora.ts
└── exception/        GlobalExceptionHandler (@RestControllerAdvice -> ApiErrorPayload)
```

---

## 10. Backend Readiness Checklist Before Connecting Live Frontend

- [ ] Provision PostgreSQL 16+ database and run Flyway/Liquibase migrations for all 28 tables + partial unique & overlap constraints.
- [ ] Seed initial `library_policies` singleton row (`currency_code = 'INR'`), initial `ADMIN` account, and institutional departments/programmes.
- [ ] Implement Spring Security HttpOnly JWT cookie filter + `XSRF-TOKEN` CSRF + explicit CORS (`allowCredentials = true`).
- [ ] Implement all 74 REST endpoints in Section 5 matching exact JSON field names in `src/types/domain.ts` and `src/types/ora.ts`.
- [ ] Implement `OraAssistantController` + `OraAssistantService` with server-side Gemini API integration and role-scoped tool execution.
- [ ] Set `VITE_DEMO_MODE=false` and `VITE_API_BASE_URL=http://localhost:8080/api/v1` in the frontend `.env` and run full end-to-end integration tests across Admin, Faculty, and Student portals.
