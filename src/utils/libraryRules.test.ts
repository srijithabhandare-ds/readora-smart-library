import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvContent,
  calculateDueDate,
  calculateFineAmount,
  calculateOccupancyMetrics,
  calculateOverdueDays,
  calculateOverdueRisk,
  computeFifoQueuePositions,
  computeFinePaymentState,
  evaluateLoanRenewal,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatIndianNumber,
  formatTime12h,
  hasOverlappingSeatBooking,
  isCopyIssuable,
  isValidIndianMobile,
  isValidIndianPinCode,
  selectNextFifoReservationForReturn,
} from './libraryRules';
import type { Reservation, SeatBooking } from '../types/domain';

test('calculateDueDate adds configured borrowing duration correctly without implicit holiday shifts', () => {
  assert.equal(calculateDueDate('2026-12-01', 14), '2026-12-15');
  assert.equal(calculateDueDate('2026-12-25', 10), '2027-01-04');
});

test('calculateOverdueDays returns 0 on or before due date and positive days after', () => {
  assert.equal(calculateOverdueDays('2026-12-15', '2026-12-09'), 0);
  assert.equal(calculateOverdueDays('2026-12-09', '2026-12-09'), 0);
  assert.equal(calculateOverdueDays('2026-12-04', '2026-12-09'), 5);
});

test('calculateFineAmount calculates INR fines with grace period accurately', () => {
  // 0 grace period, ₹5.00/day, 6 days overdue -> ₹30.00
  const zeroGrace = calculateFineAmount('2026-12-03', '2026-12-09', {
    finePerOverdueDay: 5,
    gracePeriodDays: 0,
  });
  assert.deepEqual(zeroGrace, { overdueDays: 6, eligibleOverdueDays: 6, amount: 30 });

  // 2 day grace period, ₹5.00/day, 5 days overdue -> 3 eligible days * ₹5.00 = ₹15.00
  const withGrace = calculateFineAmount('2026-12-04', '2026-12-09', {
    finePerOverdueDay: 5,
    gracePeriodDays: 2,
  });
  assert.deepEqual(withGrace, { overdueDays: 5, eligibleOverdueDays: 3, amount: 15 });
});

test('computeFinePaymentState tracks PENDING, PARTIALLY_PAID, PAID, and WAIVED cleanly', () => {
  assert.deepEqual(computeFinePaymentState(50, []), {
    paidAmount: 0,
    pendingAmount: 50,
    status: 'PENDING',
  });
  assert.deepEqual(computeFinePaymentState(50, [20]), {
    paidAmount: 20,
    pendingAmount: 30,
    status: 'PARTIALLY_PAID',
  });
  assert.deepEqual(computeFinePaymentState(50, [20, 30]), {
    paidAmount: 50,
    pendingAmount: 0,
    status: 'PAID',
  });
  assert.deepEqual(computeFinePaymentState(50, [], true), {
    paidAmount: 0,
    pendingAmount: 0,
    status: 'WAIVED',
  });
});

test('India currency, numeric grouping, DD-MM-YYYY date, and 12-hour IST time formats', () => {
  assert.equal(formatCurrency(50), '₹50.00');
  assert.equal(formatCurrency(1250), '₹1,250.00');
  assert.equal(formatCurrency(125000), '₹1,25,000.00');
  assert.equal(formatCurrency(1000000), '₹10,00,000.00');

  assert.equal(formatIndianNumber(100000), '1,00,000');
  assert.equal(formatIndianNumber(1000000), '10,00,000');

  assert.equal(formatDate('2026-12-09'), '09-12-2026');
  assert.equal(formatTime12h('09:30'), '09:30 AM');
  assert.equal(formatTime12h('14:45'), '02:45 PM');
  assert.equal(formatDateTime('2026-12-09T04:00:00Z'), '09-12-2026, 09:30 AM IST');
});

test('Indian mobile number and PIN code validators', () => {
  assert.equal(isValidIndianMobile('+91 9876543210'), true);
  assert.equal(isValidIndianMobile('+919876543210'), true);
  assert.equal(isValidIndianMobile('+91 5876543210'), false);
  assert.equal(isValidIndianMobile('+1 6175550142'), false);

  assert.equal(isValidIndianPinCode('560001'), true);
  assert.equal(isValidIndianPinCode('110016'), true);
  assert.equal(isValidIndianPinCode('012345'), false);
  assert.equal(isValidIndianPinCode('56001'), false);
});

test('calculateOccupancyMetrics distinguishes verified OCCUPIED from RESERVED seats', () => {
  const result = calculateOccupancyMetrics([
    { status: 'OCCUPIED' },
    { status: 'OCCUPIED' },
    { status: 'RESERVED' },
    { status: 'AVAILABLE' },
    { status: 'UNAVAILABLE' },
  ]);
  assert.equal(result.totalSeats, 5);
  assert.equal(result.operationalSeats, 4);
  assert.equal(result.occupiedSeats, 2);
  assert.equal(result.reservedSeats, 1);
  assert.equal(result.availableSeats, 1);
  assert.equal(result.unavailableSeats, 1);
  assert.equal(result.occupancyPercentage, 50);
});

test('calculateOverdueRisk classifies LOW, MEDIUM, HIGH transparently', () => {
  assert.equal(calculateOverdueRisk(0, 0), 'LOW');
  assert.equal(calculateOverdueRisk(1, 0), 'LOW');
  assert.equal(calculateOverdueRisk(0, 1), 'MEDIUM');
  assert.equal(calculateOverdueRisk(2, 0), 'MEDIUM');
  assert.equal(calculateOverdueRisk(2, 1), 'HIGH');
  assert.equal(calculateOverdueRisk(0, 2), 'HIGH');
});

test('isCopyIssuable blocks DAMAGED, LOST, ISSUED, and UNDER_REPAIR copies', () => {
  assert.equal(isCopyIssuable('AVAILABLE', 'GOOD'), true);
  assert.equal(isCopyIssuable('AVAILABLE', 'DAMAGED'), false);
  assert.equal(isCopyIssuable('ISSUED', 'EXCELLENT'), false);
  assert.equal(isCopyIssuable('UNDER_REPAIR', 'FAIR'), false);
  assert.equal(isCopyIssuable('LOST', 'POOR'), false);
});

test('FIFO queue positions skip cancelled/expired reservations and allocate earliest WAITING', () => {
  const sample: Reservation[] = [
    {
      id: 'r2',
      bookId: 'bk-1',
      bookTitle: 'Algorithms',
      bookAuthor: 'CLRS',
      bookIsbn: '978-0-262-04630-5',
      studentInternalId: 's2',
      studentId: 'STU-2',
      studentName: 'Student B',
      reservedAt: '2026-12-05T10:00:00Z',
      queuePosition: null,
      status: 'WAITING',
    },
    {
      id: 'r1',
      bookId: 'bk-1',
      bookTitle: 'Algorithms',
      bookAuthor: 'CLRS',
      bookIsbn: '978-0-262-04630-5',
      studentInternalId: 's1',
      studentId: 'STU-1',
      studentName: 'Student A',
      reservedAt: '2026-12-03T10:00:00Z',
      queuePosition: null,
      status: 'WAITING',
    },
    {
      id: 'r0',
      bookId: 'bk-1',
      bookTitle: 'Algorithms',
      bookAuthor: 'CLRS',
      bookIsbn: '978-0-262-04630-5',
      studentInternalId: 's0',
      studentId: 'STU-0',
      studentName: 'Student Z',
      reservedAt: '2026-12-01T10:00:00Z',
      queuePosition: 1,
      status: 'CANCELLED',
    },
  ];

  const ranked = computeFifoQueuePositions(sample);
  assert.equal(ranked.find((r) => r.id === 'r1')?.queuePosition, 1);
  assert.equal(ranked.find((r) => r.id === 'r2')?.queuePosition, 2);
  assert.equal(ranked.find((r) => r.id === 'r0')?.queuePosition, null);

  assert.equal(selectNextFifoReservationForReturn(ranked, 'bk-1', 'GOOD')?.id, 'r1');
  assert.equal(selectNextFifoReservationForReturn(ranked, 'bk-1', 'DAMAGED'), null);
});

test('hasOverlappingSeatBooking prevents double booking while permitting adjacent or cancelled slots', () => {
  const existing: Pick<
    SeatBooking,
    'id' | 'seatId' | 'bookingDate' | 'startTime' | 'endTime' | 'status'
  >[] = [
    {
      id: 'b1',
      seatId: 'st-01',
      bookingDate: '2026-12-09',
      startTime: '10:00',
      endTime: '12:00',
      status: 'CONFIRMED',
    },
    {
      id: 'b2',
      seatId: 'st-01',
      bookingDate: '2026-12-09',
      startTime: '14:00',
      endTime: '16:00',
      status: 'CANCELLED',
    },
  ];

  assert.equal(hasOverlappingSeatBooking(existing, 'st-01', '2026-12-09', '10:00', '12:00'), true);
  assert.equal(hasOverlappingSeatBooking(existing, 'st-01', '2026-12-09', '11:00', '13:00'), true);
  assert.equal(hasOverlappingSeatBooking(existing, 'st-01', '2026-12-09', '12:00', '14:00'), false);
  assert.equal(hasOverlappingSeatBooking(existing, 'st-01', '2026-12-09', '14:00', '16:00'), false);
});

test('buildCsvContent escapes commas and quotes properly with INR values', () => {
  const csv = buildCsvContent(['Title', 'Fine (INR)'], [['"Algorithms", 4th Ed.', '₹250.00']]);
  assert.equal(csv, 'Title,Fine (INR)\r\n"""Algorithms"", 4th Ed.",₹250.00');
});

test('evaluateLoanRenewal allows eligible ACTIVE loans and blocks OVERDUE, RETURNED, or capped loans', () => {
  const policy = { maxRenewals: 2, standardBorrowDays: 14 };

  const ok = evaluateLoanRenewal(
    { status: 'ACTIVE', dueDate: '2026-12-15', renewalCount: 0 },
    policy,
    '2026-12-09'
  );
  assert.equal(ok.canRenew, true);
  assert.equal(ok.nextDueDate, '2026-12-29');
  assert.equal(ok.renewalsUsed, 0);
  assert.equal(ok.renewalsRemaining, 2);

  const capped = evaluateLoanRenewal(
    { status: 'ACTIVE', dueDate: '2026-12-15', renewalCount: 2 },
    policy,
    '2026-12-09'
  );
  assert.equal(capped.canRenew, false);
  assert.match(capped.reason ?? '', /Maximum renewal limit/);

  const overdue = evaluateLoanRenewal(
    { status: 'ACTIVE', dueDate: '2026-12-05', renewalCount: 0 },
    policy,
    '2026-12-09'
  );
  assert.equal(overdue.canRenew, false);
  assert.match(overdue.reason ?? '', /Overdue/);

  const returned = evaluateLoanRenewal(
    { status: 'RETURNED', dueDate: '2026-12-15', renewalCount: 0 },
    policy,
    '2026-12-09'
  );
  assert.equal(returned.canRenew, false);
});

