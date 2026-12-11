import type {
  CopyCondition,
  CopyStatus,
  FineStatus,
  LibraryPolicy,
  OverdueRiskLevel,
  Reservation,
  SeatBooking,
  StudySeat,
} from '../types/domain';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const INDIA_TIMEZONE = 'Asia/Kolkata';

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const INDIAN_NUMBER_FORMATTER = new Intl.NumberFormat('en-IN');

/**
 * Computes whole overdue days past dueDate relative to referenceDate (UTC date midnight comparison).
 */
export function calculateOverdueDays(
  dueDateIso: string,
  referenceDateIso: string = getTodayIstIso()
): number {
  const due = new Date(`${dueDateIso.slice(0, 10)}T00:00:00Z`).getTime();
  const ref = new Date(`${referenceDateIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(due) || Number.isNaN(ref)) return 0;
  const diffDays = Math.floor((ref - due) / MS_PER_DAY);
  return Math.max(0, diffDays);
}

/**
 * Computes remaining days until dueDate (negative if overdue).
 */
export function calculateRemainingDays(
  dueDateIso: string,
  referenceDateIso: string = getTodayIstIso()
): number {
  const due = new Date(`${dueDateIso.slice(0, 10)}T00:00:00Z`).getTime();
  const ref = new Date(`${referenceDateIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(due) || Number.isNaN(ref)) return 0;
  return Math.floor((due - ref) / MS_PER_DAY);
}

/**
 * Returns today's ISO date (YYYY-MM-DD) in Asia/Kolkata (IST).
 */
export function getTodayIstIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: INDIA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '12';
  const d = parts.find((p) => p.type === 'day')?.value ?? '09';
  return `${y}-${m}-${d}`;
}

/**
 * Isolated reference date aligned with client-side Demo Mode sample dataset only.
 * In production API mode (isDemoMode === false), live IST calendar date is always used.
 */
export const DEMO_REFERENCE_DATE_ISO = '2026-12-09';

export function getAppReferenceDateIso(isDemoMode: boolean): string {
  return isDemoMode ? DEMO_REFERENCE_DATE_ISO : getTodayIstIso();
}

/**
 * Computes due date string (YYYY-MM-DD) based on issue date and configured standard borrow duration.
 * Does not automatically skip weekends or Indian public holidays unless institution enables that policy.
 */
export function calculateDueDate(issueDateIso: string, standardBorrowDays: number): string {
  const base = new Date(`${issueDateIso.slice(0, 10)}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + Math.max(1, standardBorrowDays));
  return base.toISOString().slice(0, 10);
}

export interface LoanRenewalEligibility {
  canRenew: boolean;
  reason?: string;
  renewalsUsed: number;
  maxRenewals: number;
  renewalsRemaining: number;
  nextDueDate: string;
}

/**
 * Evaluates whether a student's loan is eligible for self-renewal under institutional policy.
 */
export function evaluateLoanRenewal(
  loan: {
    status: string;
    dueDate: string;
    renewalCount?: number;
  },
  policy: Pick<LibraryPolicy, 'maxRenewals' | 'standardBorrowDays'>,
  referenceDateIso: string = getTodayIstIso()
): LoanRenewalEligibility {
  const renewalsUsed = Math.max(0, Math.floor(loan.renewalCount ?? 0));
  const maxRenewals = Math.max(0, Math.floor(policy.maxRenewals));
  const renewalsRemaining = Math.max(0, maxRenewals - renewalsUsed);
  const nextDueDate = calculateDueDate(loan.dueDate, policy.standardBorrowDays);
  const overdueDays = calculateOverdueDays(loan.dueDate, referenceDateIso);

  if (loan.status === 'RETURNED') {
    return {
      canRenew: false,
      reason: 'Returned loans cannot be renewed.',
      renewalsUsed,
      maxRenewals,
      renewalsRemaining,
      nextDueDate,
    };
  }

  if (loan.status === 'OVERDUE' || overdueDays > 0) {
    return {
      canRenew: false,
      reason: 'Overdue books must be returned or cleared at the circulation desk.',
      renewalsUsed,
      maxRenewals,
      renewalsRemaining,
      nextDueDate,
    };
  }

  if (renewalsUsed >= maxRenewals) {
    return {
      canRenew: false,
      reason: `Maximum renewal limit (${maxRenewals}) reached.`,
      renewalsUsed,
      maxRenewals,
      renewalsRemaining: 0,
      nextDueDate,
    };
  }

  return {
    canRenew: true,
    renewalsUsed,
    maxRenewals,
    renewalsRemaining,
    nextDueDate,
  };
}

/**
 * READORA Fine Formula (INR, integer paise arithmetic mirroring backend Java BigDecimal):
 * Eligible overdue days = max(0, overdueDays - gracePeriodDays)
 * Fine = eligibleOverdueDays * finePerOverdueDay (rounded to 2 decimal places)
 * Note: No GST is automatically applied to library fines.
 */
export function calculateFineAmount(
  dueDateIso: string,
  referenceDateIso: string,
  policy: Pick<LibraryPolicy, 'finePerOverdueDay' | 'gracePeriodDays'>
): { overdueDays: number; eligibleOverdueDays: number; amount: number } {
  const overdueDays = calculateOverdueDays(dueDateIso, referenceDateIso);
  const eligibleOverdueDays = Math.max(0, overdueDays - Math.max(0, policy.gracePeriodDays));
  const ratePaise = Math.round(policy.finePerOverdueDay * 100);
  const totalPaise = eligibleOverdueDays * ratePaise;
  const amount = totalPaise / 100;
  return { overdueDays, eligibleOverdueDays, amount };
}

/**
 * Computes paid amount, pending amount, and FineStatus using integer paise precision.
 */
export function computeFinePaymentState(
  originalAmount: number,
  paymentAmounts: number[],
  isWaived = false
): { paidAmount: number; pendingAmount: number; status: FineStatus } {
  const origPaise = Math.max(0, Math.round(originalAmount * 100));
  const paidPaise = Math.min(
    origPaise,
    paymentAmounts.reduce((sum, amt) => sum + Math.max(0, Math.round(amt * 100)), 0)
  );
  if (isWaived) {
    return { paidAmount: paidPaise / 100, pendingAmount: 0, status: 'WAIVED' };
  }
  const pendingPaise = Math.max(0, origPaise - paidPaise);
  let status: FineStatus = 'PENDING';
  if (pendingPaise === 0 && origPaise > 0) {
    status = 'PAID';
  } else if (paidPaise > 0 && pendingPaise > 0) {
    status = 'PARTIALLY_PAID';
  }
  return {
    paidAmount: paidPaise / 100,
    pendingAmount: pendingPaise / 100,
    status,
  };
}

/**
 * Transparent rule-based Overdue Risk Indicator (NOT ML/AI):
 * - HIGH: >= 2 current overdue books, OR >= 4 past overdue returns, OR (1 current overdue AND >= 2 past overdue)
 * - MEDIUM: 1 current overdue book, OR 2-3 past overdue returns
 * - LOW: 0 current overdue books and <= 1 past overdue return
 */
export function calculateOverdueRisk(
  pastOverdueCount: number,
  currentOverdueCount: number
): OverdueRiskLevel {
  if (
    currentOverdueCount >= 2 ||
    pastOverdueCount >= 4 ||
    (currentOverdueCount >= 1 && pastOverdueCount >= 2)
  ) {
    return 'HIGH';
  }
  if (currentOverdueCount === 1 || pastOverdueCount >= 2) {
    return 'MEDIUM';
  }
  return 'LOW';
}

/**
 * Determines whether a physical book copy is eligible for circulation or reservation allocation.
 */
export function isCopyIssuable(status: CopyStatus, condition: CopyCondition): boolean {
  if (status !== 'AVAILABLE') return false;
  if (condition === 'DAMAGED') return false;
  return true;
}

/**
 * Computes FIFO queue positions for a book's reservations.
 */
export function computeFifoQueuePositions(reservations: Reservation[]): Reservation[] {
  const byBook = new Map<string, Reservation[]>();
  for (const res of reservations) {
    if (res.status === 'WAITING') {
      const list = byBook.get(res.bookId) ?? [];
      list.push(res);
      byBook.set(res.bookId, list);
    }
  }

  const positionLookup = new Map<string, number>();
  for (const list of byBook.values()) {
    const sorted = [...list].sort(
      (a, b) => new Date(a.reservedAt).getTime() - new Date(b.reservedAt).getTime()
    );
    sorted.forEach((item, index) => {
      positionLookup.set(item.id, index + 1);
    });
  }

  return reservations.map((res) => ({
    ...res,
    queuePosition: res.status === 'WAITING' ? (positionLookup.get(res.id) ?? null) : null,
  }));
}

/**
 * Finds the earliest WAITING reservation for a returned copy, provided the copy is in eligible condition.
 */
export function selectNextFifoReservationForReturn(
  reservations: Reservation[],
  bookId: string,
  returnedCondition: CopyCondition
): Reservation | null {
  if (returnedCondition === 'DAMAGED') {
    return null;
  }
  const candidates = reservations
    .filter((r) => r.bookId === bookId && r.status === 'WAITING')
    .sort((a, b) => new Date(a.reservedAt).getTime() - new Date(b.reservedAt).getTime());

  return candidates[0] ?? null;
}

/**
 * Checks whether a seat booking overlaps with any active (CONFIRMED or CHECKED_IN) booking
 * for the same seat and date. Uses half-open interval overlap [start, end).
 */
export function hasOverlappingSeatBooking(
  existingBookings: Pick<
    SeatBooking,
    'id' | 'seatId' | 'bookingDate' | 'startTime' | 'endTime' | 'status'
  >[],
  seatId: string,
  bookingDate: string,
  startTime: string,
  endTime: string,
  excludeBookingId?: string
): boolean {
  const toMinutes = (hhmm: string): number => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };
  const reqStart = toMinutes(startTime);
  const reqEnd = toMinutes(endTime);
  if (reqEnd <= reqStart) return true;

  return existingBookings.some((booking) => {
    if (excludeBookingId && booking.id === excludeBookingId) return false;
    if (booking.seatId !== seatId) return false;
    if (booking.bookingDate !== bookingDate) return false;
    if (booking.status !== 'CONFIRMED' && booking.status !== 'CHECKED_IN') return false;

    const bStart = toMinutes(booking.startTime);
    const bEnd = toMinutes(booking.endTime);
    return reqStart < bEnd && bStart < reqEnd;
  });
}

/**
 * Computes verified seat occupancy metrics, clearly distinguishing RESERVED (booked, not checked in)
 * from OCCUPIED (verified check-in record).
 */
export function calculateOccupancyMetrics(
  seats: Pick<StudySeat, 'status'>[]
): {
  totalSeats: number;
  availableSeats: number;
  reservedSeats: number;
  occupiedSeats: number;
  unavailableSeats: number;
  operationalSeats: number;
  occupancyPercentage: number;
} {
  let availableSeats = 0;
  let reservedSeats = 0;
  let occupiedSeats = 0;
  let unavailableSeats = 0;

  for (const s of seats) {
    if (s.status === 'AVAILABLE') availableSeats++;
    else if (s.status === 'RESERVED') reservedSeats++;
    else if (s.status === 'OCCUPIED') occupiedSeats++;
    else unavailableSeats++;
  }

  const totalSeats = seats.length;
  const operationalSeats = Math.max(0, totalSeats - unavailableSeats);
  const occupancyPercentage =
    operationalSeats === 0 ? 0 : Math.round((occupiedSeats / operationalSeats) * 100);

  return {
    totalSeats,
    availableSeats,
    reservedSeats,
    occupiedSeats,
    unavailableSeats,
    operationalSeats,
    occupancyPercentage,
  };
}

/**
 * Prevents duplicate active reservations (WAITING or READY_FOR_PICKUP) by the same student for the same title.
 */
export function hasActiveReservationForBook(
  reservations: Pick<Reservation, 'bookId' | 'studentInternalId' | 'status'>[],
  bookId: string,
  studentInternalId: string
): boolean {
  return reservations.some(
    (r) =>
      r.bookId === bookId &&
      r.studentInternalId === studentInternalId &&
      (r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP')
  );
}

/**
 * Validates Indian mobile numbers: +91 followed by a valid 10-digit Indian mobile number (starting with 6-9).
 */
export function isValidIndianMobile(phone: string): boolean {
  const cleaned = phone.trim().replace(/[\s-]/g, '');
  return /^\+91[6-9]\d{9}$/.test(cleaned);
}

/**
 * Normalizes a valid Indian mobile number into "+91 XXXXXXXXXX" display format.
 */
export function normalizeIndianMobile(phone: string): string {
  const cleaned = phone.trim().replace(/[\s-]/g, '');
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) {
    return `+91 ${cleaned.slice(3)}`;
  }
  return phone.trim();
}

/**
 * Validates 6-digit Indian PIN code (cannot start with 0).
 */
export function isValidIndianPinCode(pinCode: string): boolean {
  return /^[1-9]\d{5}$/.test(pinCode.trim());
}

/**
 * Formats monetary amounts exclusively in Indian Rupees (INR, ₹) using en-IN grouping.
 * Examples: ₹50.00, ₹1,250.00, ₹1,25,000.00
 */
export function formatCurrency(amount: number): string {
  return INR_FORMATTER.format(Number.isFinite(amount) ? amount : 0);
}

/**
 * Formats integers/quantities using Indian numeric grouping (e.g., 1,00,000).
 */
export function formatIndianNumber(value: number): string {
  return INDIAN_NUMBER_FORMATTER.format(Number.isFinite(value) ? value : 0);
}

/**
 * Formats ISO date (YYYY-MM-DD or timestamp) as Indian DD-MM-YYYY in Asia/Kolkata (IST).
 * Example: 09-12-2026
 */
export function formatDate(isoDate?: string): string {
  if (!isoDate) return '—';
  // Pure YYYY-MM-DD date string: preserve calendar date directly as DD-MM-YYYY
  const plainMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (plainMatch) {
    return `${plainMatch[3]}-${plainMatch[2]}-${plainMatch[1]}`;
  }
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: INDIA_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(parsed);
  const d = parts.find((p) => p.type === 'day')?.value ?? '';
  const m = parts.find((p) => p.type === 'month')?.value ?? '';
  const y = parts.find((p) => p.type === 'year')?.value ?? '';
  return `${d}-${m}-${y}`;
}

/**
 * Formats 24-hour "HH:mm" string into 12-hour Indian AM/PM time (e.g., "14:45" -> "02:45 PM").
 */
export function formatTime12h(hhmm?: string): string {
  if (!hhmm) return '—';
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!match) return hhmm;
  const h24 = Number(match[1]);
  const mins = match[2];
  if (Number.isNaN(h24) || h24 < 0 || h24 > 23) return hhmm;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${mins} ${suffix}`;
}

/**
 * Formats ISO timestamp as "DD-MM-YYYY, hh:mm AM/PM IST" in Asia/Kolkata timezone.
 */
export function formatDateTime(isoDateTime?: string): string {
  if (!isoDateTime) return '—';
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) return isoDateTime;
  const datePart = formatDate(isoDateTime);
  const timePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: INDIA_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
    .format(parsed)
    .toUpperCase();
  return `${datePart}, ${timePart} IST`;
}

export function buildCsvContent(
  headers: string[],
  rows: (string | number | null | undefined)[][]
): string {
  const escapeCell = (val: string | number | null | undefined): string => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const headerLine = headers.map(escapeCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export function triggerCsvDownload(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): void {
  const csv = buildCsvContent(headers, rows);
  // Prepend UTF-8 BOM so Excel in India displays ₹ cleanly without mojibake
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
