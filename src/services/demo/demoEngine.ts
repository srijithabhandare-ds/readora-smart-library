import type {
  AdminAccount,
  AdminDashboardData,
  AuthUser,
  Book,
  BookCopy,
  BuildingFloor,
  CollectionStatus,
  CopyCondition,
  CopyStatus,
  Course,
  DegreeProgramme,
  Department,
  DepartmentBorrowMetric,
  Faculty,
  FacultyDashboardData,
  Fine,
  FinePayment,
  FloorOccupancyMetric,
  IndianAddress,
  LibraryPolicy,
  LibraryZone,
  Loan,
  MaintenanceIssueType,
  MaintenanceRecord,
  MaintenanceStatus,
  OccupancyOverview,
  PageResponse,
  PaymentMethod,
  PeakHourMetric,
  QueryParams,
  ReadingCategory,
  ReadingCollection,
  ReadingCollectionItem,
  ReportsBundle,
  Reservation,
  SeatBooking,
  SemesterBorrowMetric,
  Student,
  StudentDashboardData,
  StudySeat,
  Subject,
  UserRole,
  ZoneOccupancyMetric,
} from '../../types/domain';
import {
  calculateDueDate,
  calculateFineAmount,
  calculateOccupancyMetrics,
  calculateOverdueRisk,
  computeFifoQueuePositions,
  computeFinePaymentState,
  evaluateLoanRenewal,
  hasActiveReservationForBook,
  hasOverlappingSeatBooking,
  isCopyIssuable,
  isValidIndianMobile,
  isValidIndianPinCode,
  normalizeIndianMobile,
  selectNextFifoReservationForReturn,
} from '../../utils/libraryRules';
import { ApiClientError } from '../apiClient';
import {
  INITIAL_ADMINS,
  INITIAL_BOOKS,
  INITIAL_COPIES,
  INITIAL_COURSES,
  INITIAL_DEPARTMENTS,
  INITIAL_FACULTY,
  INITIAL_FINE_PAYMENTS,
  INITIAL_FINES,
  INITIAL_FLOORS,
  INITIAL_LOANS,
  INITIAL_MAINTENANCE,
  INITIAL_MONTHLY_HISTORY,
  INITIAL_PEAK_HOURS,
  INITIAL_POLICY,
  INITIAL_PROGRAMMES,
  INITIAL_READING_COLLECTIONS,
  INITIAL_RESERVATIONS,
  INITIAL_SEATS,
  INITIAL_SEAT_BOOKINGS,
  INITIAL_STUDENTS,
  INITIAL_SUBJECTS,
  INITIAL_ZONES,
} from './demoSeed';

const DEMO_SESSION_KEY = 'readora_demo_session_ref';
const TODAY_ISO = '2026-12-09';

// In-memory state (never uses localStorage as a database)
class ReadoraDemoEngine {
  private admins: AdminAccount[] = structuredClone(INITIAL_ADMINS);
  private faculty: Faculty[] = structuredClone(INITIAL_FACULTY);
  private students: Student[] = structuredClone(INITIAL_STUDENTS);
  private departments: Department[] = structuredClone(INITIAL_DEPARTMENTS);
  private programmes: DegreeProgramme[] = structuredClone(INITIAL_PROGRAMMES);
  private courses: Course[] = structuredClone(INITIAL_COURSES);
  private subjects: Subject[] = structuredClone(INITIAL_SUBJECTS);
  private collections: ReadingCollection[] = structuredClone(INITIAL_READING_COLLECTIONS);
  private booksBase = structuredClone(INITIAL_BOOKS);
  private copies: BookCopy[] = structuredClone(INITIAL_COPIES);
  private loans: Loan[] = structuredClone(INITIAL_LOANS);
  private reservations: Reservation[] = computeFifoQueuePositions(structuredClone(INITIAL_RESERVATIONS));
  private floors: BuildingFloor[] = structuredClone(INITIAL_FLOORS);
  private zones: LibraryZone[] = structuredClone(INITIAL_ZONES);
  private seats: StudySeat[] = structuredClone(INITIAL_SEATS);
  private seatBookings: SeatBooking[] = structuredClone(INITIAL_SEAT_BOOKINGS);
  private peakHours: PeakHourMetric[] = structuredClone(INITIAL_PEAK_HOURS);
  private fines: Fine[] = structuredClone(INITIAL_FINES);
  private finePayments: FinePayment[] = structuredClone(INITIAL_FINE_PAYMENTS);
  private maintenance: MaintenanceRecord[] = structuredClone(INITIAL_MAINTENANCE);
  private policy: LibraryPolicy = structuredClone(INITIAL_POLICY);
  private monthlyHistory = structuredClone(INITIAL_MONTHLY_HISTORY);
  private currentUser: AuthUser | null = null;
  private receiptCounter = 102;

  constructor() {
    this.restoreSession();
    this.recalculateDerivedMetrics();
  }

  private restoreSession() {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem(DEMO_SESSION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { id: string; role: UserRole };
      if (parsed.role === 'ADMIN') {
        const adm = this.admins.find((a) => a.id === parsed.id);
        if (adm) this.currentUser = this.toAdminAuthUser(adm);
      } else if (parsed.role === 'FACULTY') {
        const fac = this.faculty.find((f) => f.id === parsed.id);
        if (fac) this.currentUser = this.toFacultyAuthUser(fac);
      } else {
        const stu = this.students.find((s) => s.id === parsed.id);
        if (stu) this.currentUser = this.toStudentAuthUser(stu);
      }
    } catch {
      // ignore corrupted sessionStorage
    }
  }

  private saveSession(user: AuthUser | null) {
    this.currentUser = user;
    if (typeof window === 'undefined') return;
    if (!user) {
      window.sessionStorage.removeItem(DEMO_SESSION_KEY);
    } else {
      window.sessionStorage.setItem(
        DEMO_SESSION_KEY,
        JSON.stringify({ id: user.id, role: user.role })
      );
    }
  }

  private toAdminAuthUser(adm: AdminAccount): AuthUser {
    return {
      id: adm.id,
      role: 'ADMIN',
      fullName: adm.fullName,
      email: adm.email,
      staffTitle: adm.staffTitle,
      phone: adm.phone,
      accountStatus: adm.accountStatus,
    };
  }

  private toFacultyAuthUser(fac: Faculty): AuthUser {
    return {
      id: fac.id,
      role: 'FACULTY',
      fullName: fac.fullName,
      email: fac.email,
      facultyId: fac.facultyId,
      department: fac.department,
      designation: fac.designation,
      phone: fac.phone,
      accountStatus: fac.accountStatus,
    };
  }

  private toStudentAuthUser(stu: Student): AuthUser {
    return {
      id: stu.id,
      role: 'STUDENT',
      fullName: stu.fullName,
      email: stu.email,
      studentId: stu.studentId,
      department: stu.department,
      programme: stu.programme,
      course: stu.course,
      semester: stu.semester,
      academicYear: stu.academicYear,
      phone: stu.phone,
      accountStatus: stu.accountStatus,
    };
  }

  private syncSeatsFromBookings() {
    this.seats = this.seats.map((seat) => {
      if (seat.status === 'UNAVAILABLE') {
        return { ...seat, currentOccupantName: undefined, currentBookingId: undefined };
      }
      const checkedIn = this.seatBookings.find(
        (b) => b.seatId === seat.id && b.bookingDate === TODAY_ISO && b.status === 'CHECKED_IN'
      );
      if (checkedIn) {
        return {
          ...seat,
          status: 'OCCUPIED',
          currentOccupantName: checkedIn.studentName,
          currentBookingId: checkedIn.id,
        };
      }
      const reserved = this.seatBookings.find(
        (b) => b.seatId === seat.id && b.bookingDate === TODAY_ISO && b.status === 'CONFIRMED'
      );
      if (reserved) {
        return {
          ...seat,
          status: 'RESERVED',
          currentOccupantName: reserved.studentName,
          currentBookingId: reserved.id,
        };
      }
      return {
        ...seat,
        status: 'AVAILABLE',
        currentOccupantName: undefined,
        currentBookingId: undefined,
      };
    });
  }

  private hydrateCollection(col: ReadingCollection): ReadingCollection {
    const items: ReadingCollectionItem[] = col.items.map((item) => {
      const bookCopies = this.copies.filter((c) => c.bookId === item.bookId);
      const availableCopies = bookCopies.filter((c) => c.status === 'AVAILABLE').length;
      const shelfLocation = bookCopies[0]?.shelfLocation || item.shelfLocation;
      return {
        ...item,
        availableCopies,
        totalCopies: bookCopies.length || item.totalCopies,
        shelfLocation,
      };
    });
    return { ...col, items };
  }

  private hydrateFine(fine: Fine): Fine {
    const payments = this.finePayments
      .filter((p) => p.fineId === fine.id)
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
    return { ...fine, payments };
  }

  private recalculateDerivedMetrics() {
    this.reservations = computeFifoQueuePositions(this.reservations);
    this.syncSeatsFromBookings();

    this.loans = this.loans.map((loan) => {
      if (loan.status === 'RETURNED') return loan;
      const calc = calculateFineAmount(loan.dueDate, TODAY_ISO, this.policy);
      return {
        ...loan,
        status: calc.overdueDays > 0 ? 'OVERDUE' : 'ACTIVE',
        overdueDays: calc.overdueDays,
        accruedFine: calc.amount,
      };
    });

    this.students = this.students.map((stu) => {
      const stuLoans = this.loans.filter((l) => l.studentInternalId === stu.id);
      const activeLoans = stuLoans.filter((l) => l.status === 'ACTIVE' || l.status === 'OVERDUE');
      const currentOverdue = activeLoans.filter((l) => l.status === 'OVERDUE').length;
      const pendingFines = this.fines
        .filter(
          (f) =>
            f.studentInternalId === stu.id &&
            (f.status === 'PENDING' || f.status === 'PARTIALLY_PAID')
        )
        .reduce((sum, f) => sum + f.pendingAmount, 0);

      return {
        ...stu,
        activeLoansCount: activeLoans.length,
        currentOverdueCount: currentOverdue,
        outstandingFines: Math.round(pendingFines * 100) / 100,
        overdueRisk: calculateOverdueRisk(stu.pastOverdueCount, currentOverdue),
      };
    });
  }

  private hydrateBook(base: (typeof this.booksBase)[number]): Book {
    const bookCopies = this.copies.filter((c) => c.bookId === base.id);
    const availableCopies = bookCopies.filter((c) => c.status === 'AVAILABLE').length;
    const issuedCopies = bookCopies.filter((c) => c.status === 'ISSUED').length;
    const waitingQueueCount = this.reservations.filter(
      (r) => r.bookId === base.id && r.status === 'WAITING'
    ).length;
    return {
      ...base,
      totalCopies: bookCopies.length,
      availableCopies,
      issuedCopies,
      waitingQueueCount,
      copies: bookCopies,
    };
  }

  private buildOccupancyOverviewSync(): OccupancyOverview {
    this.syncSeatsFromBookings();
    const overall = calculateOccupancyMetrics(this.seats);

    const floorMetrics: FloorOccupancyMetric[] = this.floors
      .slice()
      .sort((a, b) => a.levelNumber - b.levelNumber)
      .map((fl) => {
        const flSeats = this.seats.filter((s) => s.floorId === fl.id);
        const m = calculateOccupancyMetrics(flSeats);
        return {
          floorId: fl.id,
          buildingName: fl.buildingName,
          floorName: fl.floorName,
          levelNumber: fl.levelNumber,
          totalSeats: m.totalSeats,
          availableSeats: m.availableSeats,
          reservedSeats: m.reservedSeats,
          occupiedSeats: m.occupiedSeats,
          unavailableSeats: m.unavailableSeats,
          occupancyPercentage: m.occupancyPercentage,
        };
      });

    const zoneMetrics: ZoneOccupancyMetric[] = this.zones.map((zn) => {
      const znSeats = this.seats.filter((s) => s.zoneId === zn.id);
      const m = calculateOccupancyMetrics(znSeats);
      return {
        zoneId: zn.id,
        zoneName: zn.name,
        floorId: zn.floorId,
        floorName: zn.floorName,
        isQuietZone: zn.isQuietZone,
        totalSeats: m.totalSeats,
        availableSeats: m.availableSeats,
        reservedSeats: m.reservedSeats,
        occupiedSeats: m.occupiedSeats,
        unavailableSeats: m.unavailableSeats,
        occupancyPercentage: m.occupancyPercentage,
      };
    });

    const sortedByBusy = [...zoneMetrics].sort((a, b) => b.occupancyPercentage - a.occupancyPercentage);
    const sortedByQuiet = [...zoneMetrics].sort((a, b) => a.occupancyPercentage - b.occupancyPercentage);

    return {
      buildingName: this.policy.buildingName,
      asOfTimestamp: new Date().toISOString(),
      totalSeats: overall.totalSeats,
      availableSeats: overall.availableSeats,
      reservedSeats: overall.reservedSeats,
      occupiedSeats: overall.occupiedSeats,
      unavailableSeats: overall.unavailableSeats,
      overallOccupancyPercentage: overall.occupancyPercentage,
      floors: floorMetrics,
      zones: zoneMetrics,
      busyZones: sortedByBusy.slice(0, 3),
      quietZones: sortedByQuiet.slice(0, 3),
      peakHours: this.peakHours,
    };
  }

  private async delay(ms = 90) {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  private requireRole(role: UserRole): AuthUser {
    if (!this.currentUser) {
      throw new ApiClientError({
        status: 401,
        code: 'UNAUTHENTICATED',
        message: 'Please sign in to access this resource.',
      });
    }
    if (this.currentUser.role !== role) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'You do not have permission for this portal.',
      });
    }
    return this.currentUser;
  }

  // ==================== AUTH ====================

  async login(identifier: string, password: string, expectedRole: UserRole): Promise<AuthUser> {
    await this.delay(140);
    const cleanId = identifier.trim().toLowerCase();
    if (!password || password.trim().length < 4) {
      throw new ApiClientError({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid institutional credentials. Please verify your email/ID and password.',
      });
    }

    if (expectedRole === 'ADMIN') {
      const admin = this.admins.find((a) => a.email.toLowerCase() === cleanId);
      if (!admin) {
        throw new ApiClientError({
          status: 401,
          code: 'INVALID_CREDENTIALS',
          message:
            'No administrator account matched that institutional email. In Demo Mode, use admin@readora.edu.',
        });
      }
      const user = this.toAdminAuthUser(admin);
      this.saveSession(user);
      return user;
    }

    if (expectedRole === 'FACULTY') {
      const fac = this.faculty.find(
        (f) => f.email.toLowerCase() === cleanId || f.facultyId.toLowerCase() === cleanId
      );
      if (!fac) {
        throw new ApiClientError({
          status: 401,
          code: 'INVALID_CREDENTIALS',
          message:
            'No faculty record matched that Faculty ID or email. In Demo Mode, try FAC-2026-001 or ananya.rao@readora.edu.',
        });
      }
      if (fac.accountStatus !== 'ACTIVE') {
        throw new ApiClientError({
          status: 403,
          code: 'ACCOUNT_INACTIVE',
          message: 'This faculty account is currently inactive. Please contact library administration.',
        });
      }
      const user = this.toFacultyAuthUser(fac);
      this.saveSession(user);
      return user;
    }

    const student = this.students.find(
      (s) => s.email.toLowerCase() === cleanId || s.studentId.toLowerCase() === cleanId
    );
    if (!student) {
      throw new ApiClientError({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message:
          'No student record matched that Student ID or email. In Demo Mode, try STU-2026-0104 or aarav.sharma@readora.edu.',
      });
    }
    if (student.accountStatus !== 'ACTIVE') {
      throw new ApiClientError({
        status: 403,
        code: 'ACCOUNT_INACTIVE',
        message: 'This student library account is currently inactive. Please contact the circulation desk.',
      });
    }
    const user = this.toStudentAuthUser(student);
    this.saveSession(user);
    return user;
  }

  async registerStudent(payload: {
    fullName: string;
    studentId: string;
    email: string;
    department: string;
    programme?: string;
    course: string;
    semester: number;
    academicYear?: string;
    admissionYear?: number;
    phone: string;
    address?: IndianAddress;
    password: string;
  }): Promise<AuthUser> {
    await this.delay(180);
    const normalizedId = payload.studentId.trim().toUpperCase();
    const normalizedEmail = payload.email.trim().toLowerCase();

    if (!isValidIndianMobile(payload.phone)) {
      throw new ApiClientError({
        status: 400,
        code: 'INVALID_PHONE',
        message: 'Enter a valid Indian mobile number (+91 followed by 10 digits starting with 6–9).',
        fieldErrors: { phone: 'Enter a valid 10-digit Indian mobile number.' },
      });
    }
    if (payload.address && !isValidIndianPinCode(payload.address.pinCode)) {
      throw new ApiClientError({
        status: 400,
        code: 'INVALID_PIN_CODE',
        message: 'Enter a valid 6-digit Indian PIN code.',
        fieldErrors: { pinCode: 'PIN code must be 6 digits (first digit 1–9).' },
      });
    }

    if (this.students.some((s) => s.studentId.toUpperCase() === normalizedId)) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_STUDENT_ID',
        message: `Student ID ${normalizedId} is already registered in READORA.`,
        fieldErrors: { studentId: 'This Student ID is already registered.' },
      });
    }
    if (
      this.students.some((s) => s.email.toLowerCase() === normalizedEmail) ||
      this.admins.some((a) => a.email.toLowerCase() === normalizedEmail) ||
      this.faculty.some((f) => f.email.toLowerCase() === normalizedEmail)
    ) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_EMAIL',
        message: `Institutional email ${normalizedEmail} is already in use.`,
        fieldErrors: { email: 'This institutional email is already registered.' },
      });
    }

    const created: Student = {
      id: `stu-${Date.now().toString(36)}`,
      studentId: normalizedId,
      fullName: payload.fullName.trim(),
      email: normalizedEmail,
      department: payload.department,
      programme: payload.programme?.trim() || 'B.Tech',
      course: payload.course.trim(),
      semester: payload.semester,
      academicYear: payload.academicYear || this.policy.academicYear,
      admissionYear: payload.admissionYear || 2026,
      phone: normalizeIndianMobile(payload.phone),
      address: payload.address,
      registrationDate: TODAY_ISO,
      accountStatus: 'ACTIVE',
      activeLoansCount: 0,
      totalBorrowedCount: 0,
      pastOverdueCount: 0,
      currentOverdueCount: 0,
      outstandingFines: 0,
      overdueRisk: 'LOW',
    };
    this.students.unshift(created);
    const authUser = this.toStudentAuthUser(created);
    this.saveSession(authUser);
    return authUser;
  }

  async logout(): Promise<void> {
    await this.delay(60);
    this.saveSession(null);
  }

  async getMe(): Promise<AuthUser | null> {
    await this.delay(40);
    return this.currentUser;
  }

  // ==================== ADMIN DASHBOARD ====================

  async getAdminDashboard(): Promise<AdminDashboardData> {
    this.requireRole('ADMIN');
    await this.delay();
    this.recalculateDerivedMetrics();

    const books = this.booksBase.map((b) => this.hydrateBook(b));
    const totalBookCopies = this.copies.length;
    const availableCopies = this.copies.filter((c) => c.status === 'AVAILABLE').length;
    const issuedCopies = this.copies.filter((c) => c.status === 'ISSUED').length;
    const pendingReservations = this.reservations.filter(
      (r) => r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP'
    ).length;
    const overdueLoans = this.loans.filter((l) => l.status === 'OVERDUE');
    const outstandingFines = this.fines
      .filter((f) => f.status === 'PENDING' || f.status === 'PARTIALLY_PAID')
      .reduce((acc, f) => acc + f.pendingAmount, 0);

    const occupancy = this.buildOccupancyOverviewSync();
    const totalOperationalSeats = occupancy.totalSeats - occupancy.unavailableSeats;
    const publishedCollections = this.collections.filter((c) => c.status === 'PUBLISHED').length;

    const catMap = new Map<string, { titles: number; copies: number }>();
    for (const b of books) {
      const entry = catMap.get(b.category) ?? { titles: 0, copies: 0 };
      entry.titles += 1;
      entry.copies += b.totalCopies;
      catMap.set(b.category, entry);
    }

    const loanCountByBook = new Map<string, number>();
    for (const l of this.loans) {
      loanCountByBook.set(l.bookId, (loanCountByBook.get(l.bookId) ?? 0) + 1);
    }

    const mostBorrowedBooks = books
      .map((b, idx) => ({
        bookId: b.id,
        title: b.title,
        author: b.author,
        category: b.category,
        borrowCount: (loanCountByBook.get(b.id) ?? 0) * 6 + Math.max(4, 18 - idx * 2),
        availableCopies: b.availableCopies,
        totalCopies: b.totalCopies,
      }))
      .sort((a, b) => b.borrowCount - a.borrowCount)
      .slice(0, 5);

    const mostActiveStudents = [...this.students]
      .sort((a, b) => b.totalBorrowedCount - a.totalBorrowedCount)
      .slice(0, 5)
      .map((s) => ({
        studentInternalId: s.id,
        studentId: s.studentId,
        studentName: s.fullName,
        department: s.department,
        programme: s.programme,
        semester: s.semester,
        borrowCount: s.totalBorrowedCount,
        overdueRisk: s.overdueRisk,
      }));

    return {
      stats: {
        totalBookTitles: books.length,
        totalBookCopies,
        availableCopies,
        issuedCopies,
        registeredStudents: this.students.length,
        registeredFaculty: this.faculty.length,
        pendingReservations,
        overdueBooks: overdueLoans.length,
        outstandingFines: Math.round(outstandingFines * 100) / 100,
        verifiedOccupiedSeats: occupancy.occupiedSeats,
        totalOperationalSeats,
        occupancyPercentage: occupancy.overallOccupancyPercentage,
        publishedCollections,
      },
      monthlyBorrowing: this.monthlyHistory,
      categoryDistribution: Array.from(catMap.entries()).map(([category, v]) => ({
        category,
        titles: v.titles,
        copies: v.copies,
      })),
      mostBorrowedBooks,
      mostActiveStudents,
      recentBorrowing: [...this.loans]
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
        .slice(0, 6),
      upcomingOverdue: this.loans
        .filter((l) => l.status === 'OVERDUE' || l.status === 'ACTIVE')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 6),
      latestReservations: [...this.reservations]
        .sort((a, b) => b.reservedAt.localeCompare(a.reservedAt))
        .slice(0, 5),
      latestMaintenance: [...this.maintenance]
        .sort((a, b) => b.reportDate.localeCompare(a.reportDate))
        .slice(0, 5),
    };
  }

  // ==================== BOOKS & COPIES ====================

  async getBooks(params: QueryParams = {}): Promise<PageResponse<Book>> {
    await this.delay();
    let list = this.booksBase.map((b) => this.hydrateBook(b));

    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q) ||
          b.publisher.toLowerCase().includes(q)
      );
    }
    if (params.category && params.category !== 'ALL') {
      list = list.filter((b) => b.category === params.category);
    }
    if (params.availability === 'AVAILABLE') {
      list = list.filter((b) => b.availableCopies > 0);
    } else if (params.availability === 'WAITLIST') {
      list = list.filter((b) => b.availableCopies === 0);
    }

    const sortBy = params.sortBy || 'title';
    const dir = params.sortDir === 'desc' ? -1 : 1;
    list.sort((a, b) => {
      if (sortBy === 'publicationYear') return (a.publicationYear - b.publicationYear) * dir;
      if (sortBy === 'availableCopies') return (a.availableCopies - b.availableCopies) * dir;
      if (sortBy === 'totalCopies') return (a.totalCopies - b.totalCopies) * dir;
      return (
        String(a[sortBy as keyof Book] ?? '').localeCompare(String(b[sortBy as keyof Book] ?? '')) *
        dir
      );
    });

    const page = params.page ?? 0;
    const size = params.size ?? 10;
    const start = page * size;
    return {
      content: list.slice(start, start + size),
      page,
      size,
      totalElements: list.length,
      totalPages: Math.max(1, Math.ceil(list.length / size)),
    };
  }

  async getBookById(id: string): Promise<Book> {
    await this.delay();
    const found = this.booksBase.find((b) => b.id === id);
    if (!found) {
      throw new ApiClientError({
        status: 404,
        code: 'RESOURCE_NOT_FOUND',
        message: 'Book record could not be found.',
      });
    }
    return this.hydrateBook(found);
  }

  async createBook(payload: {
    isbn: string;
    title: string;
    author: string;
    publisher: string;
    category: string;
    publicationYear: number;
    description: string;
    coverImageUrl?: string;
    initialCopies?: number;
    shelfLocation?: string;
  }): Promise<Book> {
    this.requireRole('ADMIN');
    await this.delay(140);
    if (this.booksBase.some((b) => b.isbn.toLowerCase() === payload.isbn.trim().toLowerCase())) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_ISBN',
        message: `A catalog entry with ISBN ${payload.isbn} already exists.`,
      });
    }
    const id = `bk-${Date.now().toString(36)}`;
    const base = {
      id,
      isbn: payload.isbn.trim(),
      title: payload.title.trim(),
      author: payload.author.trim(),
      publisher: payload.publisher.trim(),
      category: payload.category,
      publicationYear: payload.publicationYear,
      description: payload.description.trim(),
      coverImageUrl: payload.coverImageUrl?.trim() || undefined,
    };
    this.booksBase.unshift(base);

    const copyCount = Math.max(1, payload.initialCopies ?? 1);
    const catPrefix = payload.category.slice(0, 2).toUpperCase();
    for (let i = 0; i < copyCount; i++) {
      this.copies.push({
        id: `cp-${Date.now().toString(36)}-${i}`,
        bookId: id,
        accessionNumber: `ACC-${catPrefix}-${Math.floor(2000 + Math.random() * 7900)}-${i + 1}`,
        condition: 'EXCELLENT',
        status: 'AVAILABLE',
        shelfLocation: payload.shelfLocation?.trim() || 'Ground Floor · Main Stacks · Bay 1A',
        acquiredDate: TODAY_ISO,
      });
    }
    return this.hydrateBook(base);
  }

  async updateBook(
    id: string,
    payload: Partial<{
      isbn: string;
      title: string;
      author: string;
      publisher: string;
      category: string;
      publicationYear: number;
      description: string;
      coverImageUrl: string;
    }>
  ): Promise<Book> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const idx = this.booksBase.findIndex((b) => b.id === id);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Book not found.' });
    }
    this.booksBase[idx] = { ...this.booksBase[idx], ...payload };
    return this.hydrateBook(this.booksBase[idx]);
  }

  async deleteBook(id: string): Promise<void> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const hasActiveLoans = this.loans.some(
      (l) => l.bookId === id && (l.status === 'ACTIVE' || l.status === 'OVERDUE')
    );
    if (hasActiveLoans) {
      throw new ApiClientError({
        status: 409,
        code: 'ACTIVE_LOANS_EXIST',
        message: 'Cannot delete a book title while physical copies are currently issued on loan.',
      });
    }
    this.booksBase = this.booksBase.filter((b) => b.id !== id);
    this.copies = this.copies.filter((c) => c.bookId !== id);
  }

  async addBookCopy(
    bookId: string,
    payload: { accessionNumber: string; condition: CopyCondition; shelfLocation: string }
  ): Promise<BookCopy> {
    this.requireRole('ADMIN');
    await this.delay(120);
    if (
      this.copies.some(
        (c) => c.accessionNumber.toLowerCase() === payload.accessionNumber.trim().toLowerCase()
      )
    ) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_ACCESSION',
        message: `Accession number ${payload.accessionNumber} is already assigned to another copy.`,
      });
    }
    const copy: BookCopy = {
      id: `cp-${Date.now().toString(36)}`,
      bookId,
      accessionNumber: payload.accessionNumber.trim().toUpperCase(),
      condition: payload.condition,
      status: payload.condition === 'DAMAGED' ? 'DAMAGED' : 'AVAILABLE',
      shelfLocation: payload.shelfLocation.trim(),
      acquiredDate: TODAY_ISO,
    };
    this.copies.push(copy);
    return copy;
  }

  async updateBookCopy(
    copyId: string,
    payload: Partial<Pick<BookCopy, 'condition' | 'status' | 'shelfLocation'>>
  ): Promise<BookCopy> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const idx = this.copies.findIndex((c) => c.id === copyId);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Book copy not found.' });
    }
    if (this.copies[idx].status === 'ISSUED' && payload.status && payload.status !== 'ISSUED') {
      throw new ApiClientError({
        status: 409,
        code: 'COPY_CURRENTLY_ISSUED',
        message: 'Process a circulation return before changing the status of an issued copy.',
      });
    }
    this.copies[idx] = { ...this.copies[idx], ...payload };
    return this.copies[idx];
  }

  // ==================== STUDENTS ====================

  async getStudents(params: QueryParams = {}): Promise<PageResponse<Student>> {
    this.requireRole('ADMIN');
    await this.delay();
    this.recalculateDerivedMetrics();
    let list = [...this.students];

    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (s) =>
          s.fullName.toLowerCase().includes(q) ||
          s.studentId.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.programme.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q)
      );
    }
    if (params.department && params.department !== 'ALL') {
      list = list.filter((s) => s.department === params.department);
    }
    if (params.programme && params.programme !== 'ALL') {
      list = list.filter((s) => s.programme === params.programme);
    }
    if (params.semester && params.semester !== 'ALL') {
      list = list.filter((s) => String(s.semester) === String(params.semester));
    }
    if (params.status && params.status !== 'ALL') {
      list = list.filter((s) => s.accountStatus === params.status);
    }

    const sortBy = params.sortBy || 'fullName';
    const dir = params.sortDir === 'desc' ? -1 : 1;
    list.sort((a, b) => {
      const av = a[sortBy as keyof Student];
      const bv = b[sortBy as keyof Student];
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
    });

    const page = params.page ?? 0;
    const size = params.size ?? 10;
    return {
      content: list.slice(page * size, page * size + size),
      page,
      size,
      totalElements: list.length,
      totalPages: Math.max(1, Math.ceil(list.length / size)),
    };
  }

  async getStudentDetail(id: string): Promise<{
    student: Student;
    activeLoans: Loan[];
    borrowingHistory: Loan[];
    fines: Fine[];
    reservations: Reservation[];
  }> {
    this.requireRole('ADMIN');
    await this.delay();
    this.recalculateDerivedMetrics();
    const student = this.students.find((s) => s.id === id);
    if (!student) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Student record not found.' });
    }
    const allLoans = this.loans.filter((l) => l.studentInternalId === id);
    return {
      student,
      activeLoans: allLoans.filter((l) => l.status !== 'RETURNED'),
      borrowingHistory: allLoans,
      fines: this.fines.filter((f) => f.studentInternalId === id).map((f) => this.hydrateFine(f)),
      reservations: this.reservations.filter((r) => r.studentInternalId === id),
    };
  }

  async createStudent(payload: {
    studentId: string;
    fullName: string;
    email: string;
    department: string;
    programme?: string;
    course: string;
    semester: number;
    academicYear?: string;
    admissionYear?: number;
    phone: string;
    address?: IndianAddress;
  }): Promise<Student> {
    this.requireRole('ADMIN');
    await this.delay(140);
    const sid = payload.studentId.trim().toUpperCase();
    const email = payload.email.trim().toLowerCase();

    if (!isValidIndianMobile(payload.phone)) {
      throw new ApiClientError({
        status: 400,
        code: 'INVALID_PHONE',
        message: 'Enter a valid Indian mobile number (+91 followed by 10 digits starting with 6–9).',
      });
    }
    if (this.students.some((s) => s.studentId.toUpperCase() === sid)) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_STUDENT_ID',
        message: `Student ID ${sid} already exists.`,
      });
    }
    if (this.students.some((s) => s.email.toLowerCase() === email)) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_EMAIL',
        message: `Institutional email ${email} is already registered.`,
      });
    }
    const student: Student = {
      id: `stu-${Date.now().toString(36)}`,
      studentId: sid,
      fullName: payload.fullName.trim(),
      email,
      department: payload.department,
      programme: payload.programme?.trim() || 'B.Tech',
      course: payload.course.trim(),
      semester: payload.semester,
      academicYear: payload.academicYear || this.policy.academicYear,
      admissionYear: payload.admissionYear || 2026,
      phone: normalizeIndianMobile(payload.phone),
      address: payload.address,
      registrationDate: TODAY_ISO,
      accountStatus: 'ACTIVE',
      activeLoansCount: 0,
      totalBorrowedCount: 0,
      pastOverdueCount: 0,
      currentOverdueCount: 0,
      outstandingFines: 0,
      overdueRisk: 'LOW',
    };
    this.students.unshift(student);
    return student;
  }

  async updateStudent(
    id: string,
    payload: Partial<
      Pick<
        Student,
        | 'fullName'
        | 'email'
        | 'department'
        | 'programme'
        | 'course'
        | 'semester'
        | 'academicYear'
        | 'admissionYear'
        | 'phone'
        | 'address'
        | 'accountStatus'
      >
    >
  ): Promise<Student> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const idx = this.students.findIndex((s) => s.id === id);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Student not found.' });
    }
    const next = { ...this.students[idx], ...payload };
    if (payload.phone) {
      if (!isValidIndianMobile(payload.phone)) {
        throw new ApiClientError({
          status: 400,
          code: 'INVALID_PHONE',
          message: 'Enter a valid Indian mobile number (+91 followed by 10 digits starting with 6–9).',
        });
      }
      next.phone = normalizeIndianMobile(payload.phone);
    }
    this.students[idx] = next;
    return this.students[idx];
  }

  // ==================== CIRCULATION (ISSUE & RETURN) ====================

  async getLoans(params: QueryParams = {}): Promise<PageResponse<Loan>> {
    this.requireRole('ADMIN');
    await this.delay();
    this.recalculateDerivedMetrics();
    let list = [...this.loans];

    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (l) =>
          l.id.toLowerCase().includes(q) ||
          l.studentId.toLowerCase().includes(q) ||
          l.studentName.toLowerCase().includes(q) ||
          l.bookTitle.toLowerCase().includes(q) ||
          l.accessionNumber.toLowerCase().includes(q)
      );
    }
    if (params.status && params.status !== 'ALL') {
      list = list.filter((l) => l.status === params.status);
    }

    list.sort((a, b) => b.issueDate.localeCompare(a.issueDate));
    const page = params.page ?? 0;
    const size = params.size ?? 10;
    return {
      content: list.slice(page * size, page * size + size),
      page,
      size,
      totalElements: list.length,
      totalPages: Math.max(1, Math.ceil(list.length / size)),
    };
  }

  async issueBook(payload: { studentInternalId: string; copyId: string }): Promise<Loan> {
    const admin = this.requireRole('ADMIN');
    await this.delay(140);
    this.recalculateDerivedMetrics();

    const student = this.students.find((s) => s.id === payload.studentInternalId);
    if (!student) {
      throw new ApiClientError({
        status: 404,
        code: 'STUDENT_NOT_FOUND',
        message: 'Selected student could not be found.',
      });
    }
    if (student.accountStatus !== 'ACTIVE') {
      throw new ApiClientError({
        status: 409,
        code: 'STUDENT_INACTIVE',
        message: 'Cannot issue books to an inactive or suspended student account.',
      });
    }
    if (student.activeLoansCount >= this.policy.maxBorrowLimit) {
      throw new ApiClientError({
        status: 409,
        code: 'BORROW_LIMIT_EXCEEDED',
        message: `${student.fullName} has reached the maximum borrowing limit of ${this.policy.maxBorrowLimit} active loans.`,
      });
    }

    const copy = this.copies.find((c) => c.id === payload.copyId);
    if (!copy) {
      throw new ApiClientError({
        status: 404,
        code: 'COPY_NOT_FOUND',
        message: 'Physical book copy not found.',
      });
    }
    if (!isCopyIssuable(copy.status, copy.condition)) {
      throw new ApiClientError({
        status: 409,
        code: 'BOOK_NOT_AVAILABLE',
        message: `Copy ${copy.accessionNumber} is ${copy.status} (${copy.condition}) and cannot be issued.`,
      });
    }

    const book = this.booksBase.find((b) => b.id === copy.bookId);
    if (!book) {
      throw new ApiClientError({
        status: 404,
        code: 'BOOK_NOT_FOUND',
        message: 'Catalog title not found.',
      });
    }

    copy.status = 'ISSUED';
    const dueDate = calculateDueDate(TODAY_ISO, this.policy.standardBorrowDays);
    const loan: Loan = {
      id: `LN-2026-${Math.floor(420 + Math.random() * 500)}`,
      bookId: book.id,
      bookTitle: book.title,
      bookIsbn: book.isbn,
      copyId: copy.id,
      accessionNumber: copy.accessionNumber,
      studentInternalId: student.id,
      studentId: student.studentId,
      studentName: student.fullName,
      studentDepartment: student.department,
      studentSemester: student.semester,
      issuedBy: admin.fullName,
      issueDate: TODAY_ISO,
      dueDate,
      status: 'ACTIVE',
      overdueDays: 0,
      accruedFine: 0,
    };

    this.loans.unshift(loan);
    student.totalBorrowedCount += 1;
    this.monthlyHistory[this.monthlyHistory.length - 1].borrowed += 1;
    this.recalculateDerivedMetrics();
    return loan;
  }

  async returnBook(
    loanId: string,
    payload: { returnCondition: CopyCondition; notes?: string }
  ): Promise<{
    loan: Loan;
    assessedFine: Fine | null;
    allocatedReservation: Reservation | null;
  }> {
    const admin = this.requireRole('ADMIN');
    await this.delay(160);
    this.recalculateDerivedMetrics();

    const loan = this.loans.find((l) => l.id === loanId);
    if (!loan || loan.status === 'RETURNED') {
      throw new ApiClientError({
        status: 409,
        code: 'INVALID_LOAN_STATE',
        message: 'Active loan record could not be found or has already been returned.',
      });
    }

    const copy = this.copies.find((c) => c.id === loan.copyId);
    const student = this.students.find((s) => s.id === loan.studentInternalId);
    const fineCalc = calculateFineAmount(loan.dueDate, TODAY_ISO, this.policy);

    loan.returnDate = TODAY_ISO;
    loan.status = 'RETURNED';
    loan.overdueDays = fineCalc.overdueDays;
    loan.accruedFine = fineCalc.amount;
    loan.returnCondition = payload.returnCondition;

    if (student && fineCalc.overdueDays > 0) {
      student.pastOverdueCount += 1;
    }

    let assessedFine: Fine | null = null;
    if (fineCalc.amount > 0) {
      const existingFine = this.fines.find((f) => f.loanId === loan.id);
      if (!existingFine) {
        assessedFine = {
          id: `FN-${Math.floor(510 + Math.random() * 480)}`,
          loanId: loan.id,
          bookTitle: loan.bookTitle,
          accessionNumber: loan.accessionNumber,
          studentInternalId: loan.studentInternalId,
          studentId: loan.studentId,
          studentName: loan.studentName,
          studentDepartment: loan.studentDepartment,
          overdueDays: fineCalc.overdueDays,
          dailyRate: this.policy.finePerOverdueDay,
          amount: fineCalc.amount,
          paidAmount: 0,
          pendingAmount: fineCalc.amount,
          status: 'PENDING',
          issuedDate: TODAY_ISO,
        };
        this.fines.unshift(assessedFine);
      } else {
        assessedFine = existingFine;
      }
    }

    let allocatedReservation: Reservation | null = null;

    if (copy) {
      const prevCondition = copy.condition;
      const prevStatus = copy.status;
      copy.condition = payload.returnCondition;

      if (payload.returnCondition === 'DAMAGED') {
        copy.status = 'DAMAGED';
        this.maintenance.unshift({
          id: `MT-${Math.floor(310 + Math.random() * 680)}`,
          bookId: loan.bookId,
          bookTitle: loan.bookTitle,
          copyId: copy.id,
          accessionNumber: copy.accessionNumber,
          reportedBy: admin.fullName,
          issueType: 'OTHER',
          description:
            payload.notes?.trim() ||
            `Copy ${copy.accessionNumber} returned in DAMAGED condition on loan ${loan.id}.`,
          reportDate: TODAY_ISO,
          status: 'AWAITING_INSPECTION',
          repairCostInr: 0,
          conditionHistory: [
            {
              id: `ch-${Date.now().toString(36)}`,
              copyId: copy.id,
              accessionNumber: copy.accessionNumber,
              previousCondition: prevCondition,
              newCondition: 'DAMAGED',
              previousStatus: prevStatus,
              newStatus: 'DAMAGED',
              recordedBy: admin.fullName,
              recordedAt: new Date().toISOString(),
              notes: payload.notes?.trim() || 'Automatically quarantined on damaged return.',
            },
          ],
        });
      } else {
        copy.status = 'AVAILABLE';
        const nextWaiting = selectNextFifoReservationForReturn(
          this.reservations,
          loan.bookId,
          payload.returnCondition
        );
        if (nextWaiting) {
          const expiryDate = new Date(
            Date.now() + this.policy.reservationPickupHours * 60 * 60 * 1000
          ).toISOString();
          nextWaiting.status = 'READY_FOR_PICKUP';
          nextWaiting.allocatedCopyId = copy.id;
          nextWaiting.allocatedAccessionNumber = copy.accessionNumber;
          nextWaiting.pickupExpiryDate = expiryDate;
          nextWaiting.notifiedAt = new Date().toISOString();
          allocatedReservation = { ...nextWaiting };
        }
      }
    }

    this.monthlyHistory[this.monthlyHistory.length - 1].returned += 1;
    this.recalculateDerivedMetrics();
    return { loan, assessedFine, allocatedReservation };
  }

  // ==================== RESERVATIONS ====================

  async getAdminReservations(params: QueryParams = {}): Promise<Reservation[]> {
    this.requireRole('ADMIN');
    await this.delay();
    this.recalculateDerivedMetrics();
    let list = [...this.reservations];
    if (params.status && params.status !== 'ALL') {
      list = list.filter((r) => r.status === params.status);
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (r) =>
          r.bookTitle.toLowerCase().includes(q) ||
          r.studentName.toLowerCase().includes(q) ||
          r.studentId.toLowerCase().includes(q)
      );
    }
    return list;
  }

  async createReservation(bookId: string): Promise<Reservation> {
    const user = this.requireRole('STUDENT');
    await this.delay(140);
    this.recalculateDerivedMetrics();

    const bookBase = this.booksBase.find((b) => b.id === bookId);
    if (!bookBase) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Book title not found.' });
    }
    const hydrated = this.hydrateBook(bookBase);
    if (hydrated.availableCopies > 0) {
      throw new ApiClientError({
        status: 409,
        code: 'COPIES_AVAILABLE',
        message: 'Physical copies are currently available on the shelf—no waitlist reservation is required.',
      });
    }
    if (hasActiveReservationForBook(this.reservations, bookId, user.id)) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_RESERVATION',
        message: 'You already hold an active reservation in the queue for this title.',
      });
    }

    const reservation: Reservation = {
      id: `RES-${Math.floor(910 + Math.random() * 880)}`,
      bookId: bookBase.id,
      bookTitle: bookBase.title,
      bookAuthor: bookBase.author,
      bookIsbn: bookBase.isbn,
      studentInternalId: user.id,
      studentId: user.studentId || 'STU',
      studentName: user.fullName,
      reservedAt: new Date().toISOString(),
      queuePosition: null,
      status: 'WAITING',
    };
    this.reservations.push(reservation);
    this.recalculateDerivedMetrics();
    return this.reservations.find((r) => r.id === reservation.id)!;
  }

  async cancelReservation(reservationId: string): Promise<void> {
    if (!this.currentUser) {
      throw new ApiClientError({ status: 401, code: 'UNAUTHENTICATED', message: 'Sign in required.' });
    }
    await this.delay(110);
    const res = this.reservations.find((r) => r.id === reservationId);
    if (!res) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Reservation not found.' });
    }
    if (this.currentUser.role === 'STUDENT' && res.studentInternalId !== this.currentUser.id) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Cannot cancel another student’s reservation.',
      });
    }
    res.status = 'CANCELLED';
    res.queuePosition = null;
    this.recalculateDerivedMetrics();
  }

  async fulfillReservation(reservationId: string): Promise<Loan> {
    this.requireRole('ADMIN');
    await this.delay(150);
    const res = this.reservations.find((r) => r.id === reservationId);
    if (!res || res.status !== 'READY_FOR_PICKUP' || !res.allocatedCopyId) {
      throw new ApiClientError({
        status: 409,
        code: 'INVALID_RESERVATION',
        message: 'Only reservations in READY_FOR_PICKUP status with an allocated copy can be fulfilled.',
      });
    }
    const loan = await this.issueBook({
      studentInternalId: res.studentInternalId,
      copyId: res.allocatedCopyId,
    });
    res.status = 'FULFILLED';
    this.recalculateDerivedMetrics();
    return loan;
  }

  async expireReservation(reservationId: string): Promise<void> {
    this.requireRole('ADMIN');
    await this.delay(110);
    const res = this.reservations.find((r) => r.id === reservationId);
    if (!res) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Reservation not found.' });
    }
    res.status = 'EXPIRED';
    res.queuePosition = null;
    this.recalculateDerivedMetrics();
  }

  // ==================== STUDY SPACES & LIVE OCCUPANCY ====================

  async getOccupancyOverview(): Promise<OccupancyOverview> {
    await this.delay(70);
    return this.buildOccupancyOverviewSync();
  }

  async getFloors(): Promise<BuildingFloor[]> {
    await this.delay(60);
    return [...this.floors].sort((a, b) => a.levelNumber - b.levelNumber);
  }

  async getFloorZones(floorId: string): Promise<ZoneOccupancyMetric[]> {
    await this.delay(60);
    const overview = this.buildOccupancyOverviewSync();
    return overview.zones.filter((z) => z.floorId === floorId);
  }

  async getFloorSeats(floorId: string): Promise<StudySeat[]> {
    await this.delay(60);
    this.syncSeatsFromBookings();
    return this.seats.filter((s) => s.floorId === floorId);
  }

  async getPeakHours(): Promise<PeakHourMetric[]> {
    await this.delay(60);
    return [...this.peakHours];
  }

  async createFloor(payload: {
    buildingName?: string;
    floorName: string;
    levelNumber: number;
    description: string;
  }): Promise<BuildingFloor> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const fl: BuildingFloor = {
      id: `fl-${Date.now().toString(36)}`,
      buildingName: payload.buildingName?.trim() || this.policy.buildingName,
      floorName: payload.floorName.trim(),
      levelNumber: payload.levelNumber,
      description: payload.description.trim(),
    };
    this.floors.push(fl);
    return fl;
  }

  async createZone(payload: {
    floorId: string;
    name: string;
    category: LibraryZone['category'];
    isQuietZone: boolean;
  }): Promise<LibraryZone> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const floor = this.floors.find((f) => f.id === payload.floorId);
    if (!floor) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Floor not found.' });
    }
    const zn: LibraryZone = {
      id: `zn-${Date.now().toString(36)}`,
      floorId: floor.id,
      floorName: floor.floorName,
      name: payload.name.trim(),
      category: payload.category,
      isQuietZone: payload.isQuietZone,
    };
    this.zones.push(zn);
    return zn;
  }

  async getStudySeats(): Promise<StudySeat[]> {
    await this.delay();
    this.syncSeatsFromBookings();
    return [...this.seats];
  }

  async getSeatAvailability(
    date: string,
    startTime: string,
    endTime: string
  ): Promise<(StudySeat & { isAvailableForSlot: boolean; bookedBy?: string })[]> {
    await this.delay(80);
    this.syncSeatsFromBookings();
    return this.seats.map((seat) => {
      if (seat.status === 'UNAVAILABLE') {
        return { ...seat, isAvailableForSlot: false };
      }
      const conflict = this.seatBookings.find(
        (b) =>
          b.seatId === seat.id &&
          b.bookingDate === date &&
          (b.status === 'CONFIRMED' || b.status === 'CHECKED_IN') &&
          hasOverlappingSeatBooking([b], seat.id, date, startTime, endTime)
      );
      return {
        ...seat,
        isAvailableForSlot: !conflict,
        bookedBy: conflict?.studentName,
      };
    });
  }

  async createStudySeat(payload: {
    seatCode: string;
    zone: string;
    floor: string;
    floorId?: string;
    zoneId?: string;
    seatCategory?: StudySeat['seatCategory'];
    hasPowerOutlet: boolean;
    isQuietZone: boolean;
  }): Promise<StudySeat> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const code = payload.seatCode.trim().toUpperCase();
    if (this.seats.some((s) => s.seatCode === code)) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_SEAT',
        message: `Seat code ${code} already exists.`,
      });
    }
    const matchedFloor =
      this.floors.find((f) => f.id === payload.floorId) ||
      this.floors.find((f) => f.floorName.toLowerCase().includes(payload.floor.toLowerCase())) ||
      this.floors[0];
    const matchedZone =
      this.zones.find((z) => z.id === payload.zoneId) ||
      this.zones.find((z) => z.name.toLowerCase() === payload.zone.trim().toLowerCase()) ||
      this.zones.find((z) => z.floorId === matchedFloor?.id) ||
      this.zones[0];

    const created: StudySeat = {
      id: `st-${Date.now().toString(36)}`,
      seatCode: code,
      buildingName: this.policy.buildingName,
      floorId: matchedFloor?.id || 'fl-0',
      floor: payload.floor.trim() || matchedFloor?.floorName || 'Ground Floor',
      zoneId: matchedZone?.id || 'zn-north',
      zone: payload.zone.trim() || matchedZone?.name || 'North Reading Hall',
      seatCategory: payload.seatCategory || (payload.isQuietZone ? 'SILENT_CARREL' : 'READING_DESK'),
      hasPowerOutlet: payload.hasPowerOutlet,
      isQuietZone: payload.isQuietZone,
      status: 'AVAILABLE',
    };
    this.seats.push(created);
    return created;
  }

  async updateStudySeat(id: string, payload: Partial<StudySeat>): Promise<StudySeat> {
    this.requireRole('ADMIN');
    await this.delay(110);
    const idx = this.seats.findIndex((s) => s.id === id);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Seat not found.' });
    }
    this.seats[idx] = { ...this.seats[idx], ...payload };
    this.syncSeatsFromBookings();
    return this.seats[idx];
  }

  async getAllSeatBookings(): Promise<SeatBooking[]> {
    this.requireRole('ADMIN');
    await this.delay();
    return [...this.seatBookings].sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));
  }

  async bookStudySeat(payload: {
    seatId: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
  }): Promise<SeatBooking> {
    const user = this.requireRole('STUDENT');
    await this.delay(140);

    const seat = this.seats.find((s) => s.id === payload.seatId);
    if (!seat) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Study seat not found.' });
    }
    if (seat.status === 'UNAVAILABLE') {
      throw new ApiClientError({
        status: 409,
        code: 'SEAT_UNAVAILABLE',
        message: `Seat ${seat.seatCode} is currently unavailable for booking.`,
      });
    }

    const dailyActiveCount = this.seatBookings.filter(
      (b) =>
        b.studentInternalId === user.id &&
        b.bookingDate === payload.bookingDate &&
        (b.status === 'CONFIRMED' || b.status === 'CHECKED_IN')
    ).length;
    if (dailyActiveCount >= this.policy.dailySeatBookingLimit) {
      throw new ApiClientError({
        status: 409,
        code: 'DAILY_BOOKING_LIMIT_EXCEEDED',
        message: `You have reached the institutional limit of ${this.policy.dailySeatBookingLimit} seat bookings per day.`,
      });
    }

    if (
      hasOverlappingSeatBooking(
        this.seatBookings,
        seat.id,
        payload.bookingDate,
        payload.startTime,
        payload.endTime
      )
    ) {
      throw new ApiClientError({
        status: 409,
        code: 'SEAT_ALREADY_BOOKED',
        message: `Seat ${seat.seatCode} is already booked for an overlapping time slot on ${payload.bookingDate}.`,
      });
    }

    const booking: SeatBooking = {
      id: `SB-${Math.floor(710 + Math.random() * 280)}`,
      seatId: seat.id,
      seatCode: seat.seatCode,
      buildingName: seat.buildingName,
      floorId: seat.floorId,
      floor: seat.floor,
      zoneId: seat.zoneId,
      zone: seat.zone,
      studentInternalId: user.id,
      studentId: user.studentId || 'STU',
      studentName: user.fullName,
      bookingDate: payload.bookingDate,
      startTime: payload.startTime,
      endTime: payload.endTime,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
    };
    this.seatBookings.unshift(booking);
    this.syncSeatsFromBookings();
    return booking;
  }

  async checkInSeatBooking(bookingId: string): Promise<SeatBooking> {
    if (!this.currentUser) {
      throw new ApiClientError({ status: 401, code: 'UNAUTHENTICATED', message: 'Sign in required.' });
    }
    await this.delay(120);
    const b = this.seatBookings.find((x) => x.id === bookingId);
    if (!b) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Seat booking not found.' });
    }
    if (this.currentUser.role === 'STUDENT' && b.studentInternalId !== this.currentUser.id) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Cannot check in another student’s seat booking.',
      });
    }
    if (b.status !== 'CONFIRMED') {
      throw new ApiClientError({
        status: 409,
        code: 'INVALID_BOOKING_STATE',
        message: 'Only CONFIRMED seat reservations can be checked in.',
      });
    }
    b.status = 'CHECKED_IN';
    b.checkedInAt = new Date().toISOString();
    b.checkedInBy =
      this.currentUser.role === 'ADMIN' ? this.currentUser.fullName : `${this.currentUser.fullName} (Self Check-In)`;
    this.syncSeatsFromBookings();
    return { ...b };
  }

  async checkOutSeatBooking(bookingId: string): Promise<SeatBooking> {
    if (!this.currentUser) {
      throw new ApiClientError({ status: 401, code: 'UNAUTHENTICATED', message: 'Sign in required.' });
    }
    await this.delay(120);
    const b = this.seatBookings.find((x) => x.id === bookingId);
    if (!b) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Seat booking not found.' });
    }
    if (this.currentUser.role === 'STUDENT' && b.studentInternalId !== this.currentUser.id) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Cannot check out another student’s seat booking.',
      });
    }
    if (b.status !== 'CHECKED_IN') {
      throw new ApiClientError({
        status: 409,
        code: 'INVALID_BOOKING_STATE',
        message: 'Only CHECKED_IN study sessions can be checked out.',
      });
    }
    b.status = 'COMPLETED';
    b.checkedOutAt = new Date().toISOString();
    this.syncSeatsFromBookings();
    return { ...b };
  }

  async cancelSeatBooking(bookingId: string): Promise<void> {
    if (!this.currentUser) {
      throw new ApiClientError({ status: 401, code: 'UNAUTHENTICATED', message: 'Sign in required.' });
    }
    await this.delay(110);
    const b = this.seatBookings.find((x) => x.id === bookingId);
    if (!b) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Seat booking not found.' });
    }
    if (this.currentUser.role === 'STUDENT' && b.studentInternalId !== this.currentUser.id) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Cannot cancel another student’s seat booking.',
      });
    }
    b.status = 'CANCELLED';
    this.syncSeatsFromBookings();
  }

  // ==================== FACULTY PORTAL & READING COLLECTIONS ====================

  async getFacultyMe(): Promise<Faculty> {
    const user = this.requireRole('FACULTY');
    await this.delay(60);
    const fac = this.faculty.find((f) => f.id === user.id);
    if (!fac) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Faculty profile not found.' });
    }
    return { ...fac };
  }

  async getFacultyDashboard(): Promise<FacultyDashboardData> {
    const user = this.requireRole('FACULTY');
    await this.delay(80);
    const fac = this.faculty.find((f) => f.id === user.id)!;
    const assignedCourses = this.courses.filter((c) => c.assignedFacultyId === fac.id);
    const myCollections = this.collections
      .filter((col) => col.facultyId === fac.id)
      .map((col) => this.hydrateCollection(col));

    const allItems = myCollections.flatMap((c) => c.items);
    return {
      faculty: { ...fac },
      assignedCourses,
      collections: myCollections,
      stats: {
        assignedCoursesCount: assignedCourses.length,
        publishedCollectionsCount: myCollections.filter((c) => c.status === 'PUBLISHED').length,
        draftCollectionsCount: myCollections.filter((c) => c.status === 'DRAFT').length,
        totalCuratedBooks: allItems.length,
        requiredBooksCount: allItems.filter((i) => i.category === 'REQUIRED_READING').length,
        recommendedBooksCount: allItems.filter((i) => i.category === 'RECOMMENDED_READING').length,
      },
    };
  }

  async getFacultyCourses(): Promise<Course[]> {
    const user = this.requireRole('FACULTY');
    await this.delay(70);
    return this.courses.filter((c) => c.assignedFacultyId === user.id);
  }

  async getFacultyCollections(): Promise<ReadingCollection[]> {
    const user = this.requireRole('FACULTY');
    await this.delay(70);
    return this.collections
      .filter((c) => c.facultyId === user.id)
      .map((c) => this.hydrateCollection(c))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async createReadingCollection(payload: {
    title: string;
    courseId: string;
    subjectName: string;
    semester: number;
    academicYear: string;
    description: string;
    status?: CollectionStatus;
  }): Promise<ReadingCollection> {
    const user = this.requireRole('FACULTY');
    await this.delay(140);
    const fac = this.faculty.find((f) => f.id === user.id)!;
    const course = this.courses.find((c) => c.id === payload.courseId);
    if (!course) {
      throw new ApiClientError({ status: 404, code: 'COURSE_NOT_FOUND', message: 'Selected course not found.' });
    }
    if (course.assignedFacultyId !== fac.id) {
      throw new ApiClientError({
        status: 403,
        code: 'COURSE_NOT_ASSIGNED',
        message: 'You can only create reading collections for courses assigned to you.',
      });
    }
    const now = new Date().toISOString();
    const created: ReadingCollection = {
      id: `col-${Date.now().toString(36)}`,
      title: payload.title.trim(),
      departmentId: course.departmentId,
      departmentName: course.departmentName,
      programmeId: course.programmeId,
      programmeName: course.programmeName,
      courseId: course.id,
      courseCode: course.code,
      courseTitle: course.title,
      subjectName: payload.subjectName.trim(),
      semester: payload.semester,
      academicYear: payload.academicYear.trim(),
      facultyId: fac.id,
      facultyCode: fac.facultyId,
      facultyName: fac.fullName,
      description: payload.description.trim(),
      status: payload.status || 'PUBLISHED',
      items: [],
      createdAt: now,
      updatedAt: now,
    };
    this.collections.unshift(created);
    return this.hydrateCollection(created);
  }

  async updateReadingCollection(
    id: string,
    payload: Partial<{
      title: string;
      subjectName: string;
      semester: number;
      academicYear: string;
      description: string;
      status: CollectionStatus;
    }>
  ): Promise<ReadingCollection> {
    const user = this.requireRole('FACULTY');
    await this.delay(120);
    const idx = this.collections.findIndex((c) => c.id === id);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Reading collection not found.' });
    }
    if (this.collections[idx].facultyId !== user.id) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Faculty members can only edit their own reading collections.',
      });
    }
    this.collections[idx] = {
      ...this.collections[idx],
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    return this.hydrateCollection(this.collections[idx]);
  }

  async deleteReadingCollection(id: string): Promise<void> {
    const user = this.requireRole('FACULTY');
    await this.delay(110);
    const col = this.collections.find((c) => c.id === id);
    if (!col) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Reading collection not found.' });
    }
    if (col.facultyId !== user.id) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Faculty members can only delete their own reading collections.',
      });
    }
    this.collections = this.collections.filter((c) => c.id !== id);
  }

  async addBookToCollection(
    collectionId: string,
    payload: { bookId: string; category: ReadingCategory; facultyNotes?: string }
  ): Promise<ReadingCollection> {
    const user = this.requireRole('FACULTY');
    await this.delay(120);
    const col = this.collections.find((c) => c.id === collectionId);
    if (!col) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Reading collection not found.' });
    }
    if (col.facultyId !== user.id) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Faculty members can only modify their own reading collections.',
      });
    }
    if (col.items.some((i) => i.bookId === payload.bookId)) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_COLLECTION_BOOK',
        message: 'This catalog book is already included in the reading collection.',
      });
    }
    const bookBase = this.booksBase.find((b) => b.id === payload.bookId);
    if (!bookBase) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Catalog book not found.' });
    }
    const hydrated = this.hydrateBook(bookBase);
    const item: ReadingCollectionItem = {
      id: `ci-${Date.now().toString(36)}`,
      collectionId: col.id,
      bookId: hydrated.id,
      bookTitle: hydrated.title,
      bookAuthor: hydrated.author,
      bookIsbn: hydrated.isbn,
      category: payload.category,
      facultyNotes: payload.facultyNotes?.trim() || undefined,
      availableCopies: hydrated.availableCopies,
      totalCopies: hydrated.totalCopies,
      shelfLocation: hydrated.copies?.[0]?.shelfLocation || 'Central Stacks',
      addedAt: new Date().toISOString(),
    };
    col.items.push(item);
    col.updatedAt = new Date().toISOString();
    return this.hydrateCollection(col);
  }

  async removeBookFromCollection(collectionId: string, itemId: string): Promise<ReadingCollection> {
    const user = this.requireRole('FACULTY');
    await this.delay(100);
    const col = this.collections.find((c) => c.id === collectionId);
    if (!col) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Reading collection not found.' });
    }
    if (col.facultyId !== user.id) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Faculty members can only modify their own reading collections.',
      });
    }
    col.items = col.items.filter((i) => i.id !== itemId);
    col.updatedAt = new Date().toISOString();
    return this.hydrateCollection(col);
  }

  // ==================== ADMIN ACADEMICS & COLLECTIONS ====================

  async getDepartments(): Promise<Department[]> {
    await this.delay(60);
    return [...this.departments];
  }

  async createDepartment(payload: {
    code: string;
    name: string;
    headOfDepartment?: string;
  }): Promise<Department> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const code = payload.code.trim().toUpperCase();
    if (this.departments.some((d) => d.code === code || d.name.toLowerCase() === payload.name.trim().toLowerCase())) {
      throw new ApiClientError({ status: 409, code: 'DUPLICATE_DEPARTMENT', message: 'Department code or name already exists.' });
    }
    const created: Department = {
      id: `dept-${Date.now().toString(36)}`,
      code,
      name: payload.name.trim(),
      headOfDepartment: payload.headOfDepartment?.trim() || undefined,
    };
    this.departments.push(created);
    return created;
  }

  async getProgrammes(): Promise<DegreeProgramme[]> {
    await this.delay(60);
    return [...this.programmes];
  }

  async createProgramme(payload: {
    code: string;
    name: string;
    departmentId: string;
    totalSemesters: number;
    isCustom?: boolean;
  }): Promise<DegreeProgramme> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const dept = this.departments.find((d) => d.id === payload.departmentId);
    if (!dept) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Department not found.' });
    }
    const created: DegreeProgramme = {
      id: `prog-${Date.now().toString(36)}`,
      code: payload.code.trim(),
      name: payload.name.trim(),
      departmentId: dept.id,
      departmentName: dept.name,
      totalSemesters: payload.totalSemesters,
      isCustom: payload.isCustom,
    };
    this.programmes.push(created);
    return created;
  }

  async getCourses(params: QueryParams = {}): Promise<Course[]> {
    await this.delay(60);
    let list = [...this.courses];
    if (params.department && params.department !== 'ALL') {
      list = list.filter((c) => c.departmentName === params.department || c.departmentId === params.department);
    }
    if (params.semester && params.semester !== 'ALL') {
      list = list.filter((c) => String(c.semester) === String(params.semester));
    }
    return list;
  }

  async createCourse(payload: {
    code: string;
    title: string;
    departmentId: string;
    programmeId: string;
    semester: number;
    academicYear: string;
    assignedFacultyId?: string;
  }): Promise<Course> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const dept = this.departments.find((d) => d.id === payload.departmentId);
    const prog = this.programmes.find((p) => p.id === payload.programmeId);
    if (!dept || !prog) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Department or degree programme not found.' });
    }
    const fac = payload.assignedFacultyId
      ? this.faculty.find((f) => f.id === payload.assignedFacultyId)
      : undefined;
    const created: Course = {
      id: `crs-${Date.now().toString(36)}`,
      code: payload.code.trim().toUpperCase(),
      title: payload.title.trim(),
      departmentId: dept.id,
      departmentName: dept.name,
      programmeId: prog.id,
      programmeName: prog.name,
      semester: payload.semester,
      academicYear: payload.academicYear.trim(),
      assignedFacultyId: fac?.id,
      assignedFacultyName: fac?.fullName,
    };
    this.courses.push(created);
    if (fac && !fac.assignedCourseIds.includes(created.id)) {
      fac.assignedCourseIds.push(created.id);
    }
    return created;
  }

  async assignFacultyToCourse(courseId: string, facultyId: string): Promise<Course> {
    this.requireRole('ADMIN');
    await this.delay(100);
    const course = this.courses.find((c) => c.id === courseId);
    const fac = this.faculty.find((f) => f.id === facultyId);
    if (!course || !fac) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Course or faculty account not found.' });
    }
    course.assignedFacultyId = fac.id;
    course.assignedFacultyName = fac.fullName;
    if (!fac.assignedCourseIds.includes(course.id)) {
      fac.assignedCourseIds.push(course.id);
    }
    return { ...course };
  }

  async getSubjects(): Promise<Subject[]> {
    await this.delay(60);
    return [...this.subjects];
  }

  async createSubject(payload: {
    code: string;
    name: string;
    courseId: string;
    semester: number;
    assignedFacultyId?: string;
  }): Promise<Subject> {
    this.requireRole('ADMIN');
    await this.delay(120);
    const course = this.courses.find((c) => c.id === payload.courseId);
    if (!course) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Course not found.' });
    }
    const fac = payload.assignedFacultyId
      ? this.faculty.find((f) => f.id === payload.assignedFacultyId)
      : undefined;
    const created: Subject = {
      id: `sub-${Date.now().toString(36)}`,
      code: payload.code.trim().toUpperCase(),
      name: payload.name.trim(),
      courseId: course.id,
      courseTitle: course.title,
      departmentName: course.departmentName,
      semester: payload.semester,
      assignedFacultyId: fac?.id ?? course.assignedFacultyId,
      assignedFacultyName: fac?.fullName ?? course.assignedFacultyName,
    };
    this.subjects.push(created);
    return created;
  }

  async getFacultyList(): Promise<Faculty[]> {
    this.requireRole('ADMIN');
    await this.delay(60);
    return [...this.faculty];
  }

  async createFaculty(payload: {
    facultyId: string;
    fullName: string;
    email: string;
    department: string;
    designation: string;
    phone: string;
  }): Promise<Faculty> {
    this.requireRole('ADMIN');
    await this.delay(130);
    if (!isValidIndianMobile(payload.phone)) {
      throw new ApiClientError({
        status: 400,
        code: 'INVALID_PHONE',
        message: 'Enter a valid Indian mobile number (+91 followed by 10 digits starting with 6–9).',
      });
    }
    const code = payload.facultyId.trim().toUpperCase();
    const email = payload.email.trim().toLowerCase();
    if (this.faculty.some((f) => f.facultyId === code || f.email.toLowerCase() === email)) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_FACULTY',
        message: 'A faculty account with this Faculty ID or institutional email already exists.',
      });
    }
    const created: Faculty = {
      id: `fac-${Date.now().toString(36)}`,
      facultyId: code,
      fullName: payload.fullName.trim(),
      email,
      department: payload.department,
      designation: payload.designation.trim(),
      phone: normalizeIndianMobile(payload.phone),
      assignedCourseIds: [],
      joinedDate: TODAY_ISO,
      accountStatus: 'ACTIVE',
    };
    this.faculty.push(created);
    return created;
  }

  async getAdminCollections(): Promise<ReadingCollection[]> {
    this.requireRole('ADMIN');
    await this.delay(70);
    return this.collections
      .map((c) => this.hydrateCollection(c))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  // ==================== STUDENT READING COLLECTIONS ====================

  async getStudentCollections(params: QueryParams = {}): Promise<ReadingCollection[]> {
    await this.delay(70);
    let list = this.collections
      .filter((c) => c.status === 'PUBLISHED')
      .map((c) => this.hydrateCollection(c));

    if (params.department && params.department !== 'ALL') {
      list = list.filter((c) => c.departmentName === params.department || c.departmentId === params.department);
    }
    if (params.course && params.course !== 'ALL') {
      list = list.filter((c) => c.courseId === params.course || c.courseTitle === params.course);
    }
    if (params.semester && params.semester !== 'ALL') {
      list = list.filter((c) => String(c.semester) === String(params.semester));
    }
    if (params.academicYear && params.academicYear !== 'ALL') {
      list = list.filter((c) => c.academicYear === params.academicYear);
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.courseTitle.toLowerCase().includes(q) ||
          c.courseCode.toLowerCase().includes(q) ||
          c.facultyName.toLowerCase().includes(q) ||
          c.subjectName.toLowerCase().includes(q)
      );
    }
    return list;
  }

  async getStudentCollectionById(id: string): Promise<ReadingCollection> {
    await this.delay(60);
    const col = this.collections.find((c) => c.id === id && c.status === 'PUBLISHED');
    if (!col) {
      throw new ApiClientError({
        status: 404,
        code: 'NOT_FOUND',
        message: 'Published reading collection not found.',
      });
    }
    return this.hydrateCollection(col);
  }

  async getStudentCollectionBooks(id: string): Promise<ReadingCollectionItem[]> {
    const col = await this.getStudentCollectionById(id);
    return col.items;
  }

  // ==================== FINES & MANUAL INR PAYMENTS ====================

  async getAdminFines(params: QueryParams = {}): Promise<Fine[]> {
    this.requireRole('ADMIN');
    await this.delay();
    let list = this.fines.map((f) => this.hydrateFine(f));
    if (params.status && params.status !== 'ALL') {
      list = list.filter((f) => f.status === params.status);
    }
    if (params.department && params.department !== 'ALL') {
      list = list.filter((f) => f.studentDepartment === params.department);
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (f) =>
          f.studentName.toLowerCase().includes(q) ||
          f.studentId.toLowerCase().includes(q) ||
          f.bookTitle.toLowerCase().includes(q) ||
          f.loanId.toLowerCase().includes(q)
      );
    }
    return list;
  }

  async getAdminPayments(params: QueryParams = {}): Promise<FinePayment[]> {
    this.requireRole('ADMIN');
    await this.delay(70);
    let list = [...this.finePayments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (p) =>
          p.receiptNumber.toLowerCase().includes(q) ||
          p.studentName.toLowerCase().includes(q) ||
          p.studentId.toLowerCase().includes(q) ||
          p.transactionReference.toLowerCase().includes(q)
      );
    }
    if (params.department && params.department !== 'ALL') {
      list = list.filter((p) => p.studentDepartment === params.department);
    }
    return list;
  }

  async getStudentPayments(): Promise<FinePayment[]> {
    const user = this.requireRole('STUDENT');
    await this.delay(70);
    return this.finePayments
      .filter((p) => p.studentInternalId === user.id)
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }

  async recordManualFinePayment(payload: {
    fineId: string;
    amountPaid: number;
    paymentMethod: PaymentMethod;
    transactionReference: string;
    notes?: string;
  }): Promise<{ fine: Fine; payment: FinePayment }> {
    const admin = this.requireRole('ADMIN');
    await this.delay(140);
    const fine = this.fines.find((f) => f.id === payload.fineId);
    if (!fine) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Fine record not found.' });
    }
    if (fine.status === 'PAID' || fine.status === 'WAIVED') {
      throw new ApiClientError({
        status: 409,
        code: 'FINE_ALREADY_SETTLED',
        message: 'This fine has already been settled.',
      });
    }

    if (!Number.isFinite(payload.amountPaid) || payload.amountPaid <= 0) {
      throw new ApiClientError({
        status: 400,
        code: 'INVALID_PAYMENT_AMOUNT',
        message: 'Payment amount must be greater than ₹0.00.',
      });
    }
    if (payload.amountPaid > fine.pendingAmount + 0.001) {
      throw new ApiClientError({
        status: 400,
        code: 'PAYMENT_EXCEEDS_PENDING',
        message: 'Payment amount cannot exceed the remaining pending fine balance.',
      });
    }

    const nextState = computeFinePaymentState(fine.amount, [fine.paidAmount, payload.amountPaid]);

    const ref =
      payload.transactionReference.trim() ||
      (payload.paymentMethod === 'CASH' ? `CASH-CTR-${this.receiptCounter}` : `REF-${Date.now().toString(36).toUpperCase()}`);
    const receiptNumber = `RDR-RCP-2026-${String(this.receiptCounter++).padStart(4, '0')}`;

    const payment: FinePayment = {
      id: `PAY-2026-${this.receiptCounter}`,
      receiptNumber,
      fineId: fine.id,
      studentInternalId: fine.studentInternalId,
      studentId: fine.studentId,
      studentName: fine.studentName,
      studentDepartment: fine.studentDepartment || 'General',
      bookTitle: fine.bookTitle,
      accessionNumber: fine.accessionNumber,
      originalFineAmount: fine.amount,
      amountPaid: Math.round(payload.amountPaid * 100) / 100,
      pendingAmountAfter: nextState.pendingAmount,
      paymentMethod: payload.paymentMethod,
      transactionReference: ref,
      paymentDate: new Date().toISOString(),
      recordedBy: admin.fullName,
      recordedByTitle: admin.staffTitle || 'Library Circulation Officer',
      notes: payload.notes?.trim() || undefined,
    };

    this.finePayments.unshift(payment);
    fine.paidAmount = nextState.paidAmount;
    fine.pendingAmount = nextState.pendingAmount;
    fine.status = nextState.status;
    fine.lastPaymentMethod = payload.paymentMethod;
    fine.lastTransactionRef = ref;
    if (nextState.status === 'PAID') {
      fine.settledDate = TODAY_ISO;
      fine.settledBy = admin.fullName;
    }

    this.monthlyHistory[this.monthlyHistory.length - 1].finesCollected =
      Math.round(
        (this.monthlyHistory[this.monthlyHistory.length - 1].finesCollected + payment.amountPaid) *
          100
      ) / 100;

    this.recalculateDerivedMetrics();
    return { fine: this.hydrateFine(fine), payment };
  }

  async recordFinePayment(fineId: string): Promise<Fine> {
    const fine = this.fines.find((f) => f.id === fineId);
    if (!fine) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Fine record not found.' });
    }
    const { fine: updated } = await this.recordManualFinePayment({
      fineId,
      amountPaid: fine.pendingAmount,
      paymentMethod: 'CASH',
      transactionReference: `CASH-CTR-${this.receiptCounter}`,
      notes: 'Full counter cash settlement.',
    });
    return updated;
  }

  async waiveFine(fineId: string, reason: string): Promise<Fine> {
    const admin = this.requireRole('ADMIN');
    await this.delay(130);
    const fine = this.fines.find((f) => f.id === fineId);
    if (!fine) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Fine record not found.' });
    }
    if (fine.status === 'PAID' || fine.status === 'WAIVED') {
      throw new ApiClientError({
        status: 409,
        code: 'FINE_ALREADY_SETTLED',
        message: 'This fine has already been settled.',
      });
    }
    fine.status = 'WAIVED';
    fine.pendingAmount = 0;
    fine.settledDate = TODAY_ISO;
    fine.settledBy = admin.fullName;
    fine.waiverReason = reason.trim();
    this.recalculateDerivedMetrics();
    return this.hydrateFine(fine);
  }

  // ==================== MAINTENANCE ====================

  async getMaintenanceRecords(params: QueryParams = {}): Promise<MaintenanceRecord[]> {
    this.requireRole('ADMIN');
    await this.delay();
    let list = [...this.maintenance];
    if (params.status && params.status !== 'ALL') {
      list = list.filter((m) => m.status === params.status);
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (m) =>
          m.bookTitle.toLowerCase().includes(q) ||
          m.accessionNumber.toLowerCase().includes(q) ||
          m.id.toLowerCase().includes(q)
      );
    }
    return list;
  }

  async createMaintenanceRecord(payload: {
    copyId: string;
    issueType: MaintenanceIssueType;
    description: string;
    initialStatus: MaintenanceStatus;
    repairCostInr?: number;
  }): Promise<MaintenanceRecord> {
    const admin = this.requireRole('ADMIN');
    await this.delay(130);
    const copy = this.copies.find((c) => c.id === payload.copyId);
    if (!copy) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Book copy not found.' });
    }
    if (copy.status === 'ISSUED') {
      throw new ApiClientError({
        status: 409,
        code: 'COPY_ISSUED',
        message: 'Return the active loan before logging maintenance for an issued copy.',
      });
    }
    const book = this.booksBase.find((b) => b.id === copy.bookId);
    const prevCond = copy.condition;
    const prevStatus = copy.status;

    const nextCopyStatus: CopyStatus =
      payload.issueType === 'LOST_COPY'
        ? 'LOST'
        : payload.initialStatus === 'UNDER_REPAIR'
          ? 'UNDER_REPAIR'
          : 'DAMAGED';

    copy.status = nextCopyStatus;
    copy.condition = payload.issueType === 'LOST_COPY' ? 'POOR' : 'DAMAGED';

    const rec: MaintenanceRecord = {
      id: `MT-${Math.floor(320 + Math.random() * 650)}`,
      bookId: copy.bookId,
      bookTitle: book?.title || 'Unknown Title',
      copyId: copy.id,
      accessionNumber: copy.accessionNumber,
      reportedBy: admin.fullName,
      issueType: payload.issueType,
      description: payload.description.trim(),
      reportDate: TODAY_ISO,
      status: payload.initialStatus,
      repairCostInr: payload.repairCostInr ?? 0,
      conditionHistory: [
        {
          id: `ch-${Date.now().toString(36)}`,
          copyId: copy.id,
          accessionNumber: copy.accessionNumber,
          previousCondition: prevCond,
          newCondition: copy.condition,
          previousStatus: prevStatus,
          newStatus: copy.status,
          recordedBy: admin.fullName,
          recordedAt: new Date().toISOString(),
          notes: payload.description.trim(),
        },
      ],
    };
    this.maintenance.unshift(rec);
    return rec;
  }

  async updateMaintenanceRecord(
    id: string,
    payload: {
      status: MaintenanceStatus;
      resolution?: string;
      repairCostInr?: number;
      restoreCopyCondition?: CopyCondition;
      restoreAvailability?: boolean;
    }
  ): Promise<MaintenanceRecord> {
    const admin = this.requireRole('ADMIN');
    await this.delay(130);
    const rec = this.maintenance.find((m) => m.id === id);
    if (!rec) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Maintenance record not found.' });
    }

    const copy = this.copies.find((c) => c.id === rec.copyId);
    rec.status = payload.status;
    if (payload.resolution) rec.resolution = payload.resolution.trim();
    if (typeof payload.repairCostInr === 'number') rec.repairCostInr = payload.repairCostInr;
    if (payload.status === 'REPAIRED' || payload.status === 'WRITTEN_OFF') {
      rec.completionDate = TODAY_ISO;
    }

    if (copy) {
      const prevCondition = copy.condition;
      const prevStatus = copy.status;
      if (payload.status === 'REPAIRED') {
        copy.condition = payload.restoreCopyCondition || 'GOOD';
        copy.status = payload.restoreAvailability !== false ? 'AVAILABLE' : 'DAMAGED';
      } else if (payload.status === 'UNDER_REPAIR') {
        copy.status = 'UNDER_REPAIR';
      } else if (payload.status === 'WRITTEN_OFF') {
        copy.status = 'LOST';
      }
      rec.conditionHistory.unshift({
        id: `ch-${Date.now().toString(36)}`,
        copyId: copy.id,
        accessionNumber: copy.accessionNumber,
        previousCondition: prevCondition,
        newCondition: copy.condition,
        previousStatus: prevStatus,
        newStatus: copy.status,
        recordedBy: admin.fullName,
        recordedAt: new Date().toISOString(),
        notes: payload.resolution?.trim() || `Maintenance status updated to ${payload.status}.`,
      });
    }
    return rec;
  }

  // ==================== POLICIES & ADMIN ACCOUNTS ====================

  async getPolicy(): Promise<LibraryPolicy> {
    await this.delay(60);
    return { ...this.policy };
  }

  async updatePolicy(
    payload: Partial<Omit<LibraryPolicy, 'currencyCode' | 'updatedAt' | 'updatedBy'>>
  ): Promise<LibraryPolicy> {
    const admin = this.requireRole('ADMIN');
    await this.delay(130);
    this.policy = {
      ...this.policy,
      ...payload,
      currencyCode: 'INR',
      updatedAt: new Date().toISOString(),
      updatedBy: admin.fullName,
    };
    if (payload.buildingName) {
      this.floors = this.floors.map((f) => ({ ...f, buildingName: payload.buildingName! }));
      this.seats = this.seats.map((s) => ({ ...s, buildingName: payload.buildingName! }));
    }
    this.recalculateDerivedMetrics();
    return { ...this.policy };
  }

  async getAdmins(): Promise<AdminAccount[]> {
    this.requireRole('ADMIN');
    await this.delay(60);
    return [...this.admins];
  }

  async createAdminAccount(payload: {
    fullName: string;
    email: string;
    staffTitle: string;
    phone?: string;
    password: string;
  }): Promise<AdminAccount> {
    this.requireRole('ADMIN');
    await this.delay(130);
    const email = payload.email.trim().toLowerCase();
    if (this.admins.some((a) => a.email.toLowerCase() === email)) {
      throw new ApiClientError({
        status: 409,
        code: 'DUPLICATE_EMAIL',
        message: 'An administrator account with this institutional email already exists.',
      });
    }
    const created: AdminAccount = {
      id: `adm-${Date.now().toString(36)}`,
      fullName: payload.fullName.trim(),
      email,
      staffTitle: payload.staffTitle.trim(),
      phone: payload.phone ? normalizeIndianMobile(payload.phone) : undefined,
      createdAt: new Date().toISOString(),
      accountStatus: 'ACTIVE',
    };
    this.admins.push(created);
    return created;
  }

  // ==================== REPORTS ====================

  async getReports(params: QueryParams = {}): Promise<ReportsBundle> {
    this.requireRole('ADMIN');
    await this.delay(120);
    this.recalculateDerivedMetrics();

    let books = this.booksBase.map((b) => this.hydrateBook(b));
    if (params.category && params.category !== 'ALL') {
      books = books.filter((b) => b.category === params.category);
    }

    let filteredLoans = [...this.loans];
    if (params.department && params.department !== 'ALL') {
      filteredLoans = filteredLoans.filter((l) => l.studentDepartment === params.department);
    }
    if (params.semester && params.semester !== 'ALL') {
      filteredLoans = filteredLoans.filter((l) => String(l.studentSemester ?? '') === String(params.semester));
    }

    let filteredFines = [...this.fines];
    if (params.department && params.department !== 'ALL') {
      filteredFines = filteredFines.filter((f) => f.studentDepartment === params.department);
    }
    if (params.paymentStatus && params.paymentStatus !== 'ALL') {
      filteredFines = filteredFines.filter((f) => f.status === params.paymentStatus);
    }

    const loanCountByBook = new Map<string, number>();
    for (const l of filteredLoans) {
      loanCountByBook.set(l.bookId, (loanCountByBook.get(l.bookId) ?? 0) + 1);
    }

    const rankedBooks = books.map((b, i) => ({
      bookId: b.id,
      title: b.title,
      author: b.author,
      category: b.category,
      borrowCount: (loanCountByBook.get(b.id) ?? 0) * 5 + Math.max(2, 16 - i * 2),
      availableCopies: b.availableCopies,
      totalCopies: b.totalCopies,
    }));

    const catAvailMap = new Map<
      string,
      { totalCopies: number; availableCopies: number; issuedCopies: number; unavailableCopies: number }
    >();
    for (const b of books) {
      const curr = catAvailMap.get(b.category) ?? {
        totalCopies: 0,
        availableCopies: 0,
        issuedCopies: 0,
        unavailableCopies: 0,
      };
      curr.totalCopies += b.totalCopies;
      curr.availableCopies += b.availableCopies;
      curr.issuedCopies += b.issuedCopies;
      curr.unavailableCopies += Math.max(0, b.totalCopies - b.availableCopies - b.issuedCopies);
      catAvailMap.set(b.category, curr);
    }

    const deptBorrowMap = new Map<string, DepartmentBorrowMetric>();
    for (const dept of this.departments) {
      const dLoans = filteredLoans.filter((l) => l.studentDepartment === dept.name);
      const dCols = this.collections.filter(
        (c) => c.departmentName === dept.name && c.status === 'PUBLISHED'
      ).length;
      if (params.department && params.department !== 'ALL' && params.department !== dept.name) continue;
      deptBorrowMap.set(dept.name, {
        department: dept.name,
        totalLoans: dLoans.length,
        activeLoans: dLoans.filter((l) => l.status === 'ACTIVE' || l.status === 'OVERDUE').length,
        overdueLoans: dLoans.filter((l) => l.status === 'OVERDUE').length,
        readingCollections: dCols,
      });
    }

    const semMap = new Map<number, { totalLoans: number; studentIds: Set<string> }>();
    for (let s = 1; s <= 8; s++) {
      semMap.set(s, { totalLoans: 0, studentIds: new Set() });
    }
    for (const st of this.students) {
      if (params.department && params.department !== 'ALL' && st.department !== params.department) continue;
      const entry = semMap.get(st.semester);
      if (entry) entry.studentIds.add(st.id);
    }
    for (const l of filteredLoans) {
      const sem = l.studentSemester ?? 3;
      const entry = semMap.get(sem);
      if (entry) entry.totalLoans += 1;
    }
    const semesterBorrowing: SemesterBorrowMetric[] = Array.from(semMap.entries())
      .filter(([, v]) => v.totalLoans > 0 || v.studentIds.size > 0)
      .map(([sem, v]) => ({
        semester: `Sem ${sem}`,
        totalLoans: v.totalLoans,
        activeStudents: v.studentIds.size,
      }));

    const occupancy = this.buildOccupancyOverviewSync();
    const publishedCollections = this.collections.filter((c) => c.status === 'PUBLISHED');
    const totalMaintenanceExpense = this.maintenance.reduce(
      (sum, m) => sum + (m.repairCostInr ?? 0),
      0
    );

    let filteredStudents = [...this.students];
    if (params.department && params.department !== 'ALL') {
      filteredStudents = filteredStudents.filter((s) => s.department === params.department);
    }
    if (params.semester && params.semester !== 'ALL') {
      filteredStudents = filteredStudents.filter((s) => String(s.semester) === String(params.semester));
    }

    return {
      monthlyStats: this.monthlyHistory,
      mostBorrowedBooks: [...rankedBooks].sort((a, b) => b.borrowCount - a.borrowCount).slice(0, 6),
      leastBorrowedBooks: [...rankedBooks].sort((a, b) => a.borrowCount - b.borrowCount).slice(0, 5),
      mostActiveStudents: [...filteredStudents]
        .sort((a, b) => b.totalBorrowedCount - a.totalBorrowedCount)
        .slice(0, 6)
        .map((s) => ({
          studentInternalId: s.id,
          studentId: s.studentId,
          studentName: s.fullName,
          department: s.department,
          programme: s.programme,
          semester: s.semester,
          borrowCount: s.totalBorrowedCount,
          overdueRisk: s.overdueRisk,
        })),
      departmentBorrowing: Array.from(deptBorrowMap.values()),
      semesterBorrowing,
      availabilityByCategory: Array.from(catAvailMap.entries()).map(([category, v]) => ({
        category,
        ...v,
      })),
      overdueSummary: {
        totalOverdueLoans: filteredLoans.filter((l) => l.status === 'OVERDUE').length,
        lowRiskMembers: filteredStudents.filter((s) => s.overdueRisk === 'LOW').length,
        mediumRiskMembers: filteredStudents.filter((s) => s.overdueRisk === 'MEDIUM').length,
        highRiskMembers: filteredStudents.filter((s) => s.overdueRisk === 'HIGH').length,
      },
      fineSummary: {
        totalAssessed:
          Math.round(filteredFines.reduce((a, f) => a + f.amount, 0) * 100) / 100,
        totalCollected:
          Math.round(filteredFines.reduce((a, f) => a + f.paidAmount, 0) * 100) / 100,
        totalPending:
          Math.round(
            filteredFines
              .filter((f) => f.status === 'PENDING' || f.status === 'PARTIALLY_PAID')
              .reduce((a, f) => a + f.pendingAmount, 0) * 100
          ) / 100,
        totalWaived:
          Math.round(
            filteredFines
              .filter((f) => f.status === 'WAIVED')
              .reduce((a, f) => a + f.amount, 0) * 100
          ) / 100,
      },
      reservationSummary: {
        waiting: this.reservations.filter((r) => r.status === 'WAITING').length,
        readyForPickup: this.reservations.filter((r) => r.status === 'READY_FOR_PICKUP').length,
        fulfilled: this.reservations.filter((r) => r.status === 'FULFILLED').length,
        cancelled: this.reservations.filter((r) => r.status === 'CANCELLED').length,
        expired: this.reservations.filter((r) => r.status === 'EXPIRED').length,
      },
      maintenanceSummary: {
        reported: this.maintenance.filter((m) => m.status === 'REPORTED').length,
        awaitingInspection: this.maintenance.filter((m) => m.status === 'AWAITING_INSPECTION').length,
        underRepair: this.maintenance.filter((m) => m.status === 'UNDER_REPAIR').length,
        repaired: this.maintenance.filter((m) => m.status === 'REPAIRED').length,
        writtenOff: this.maintenance.filter((m) => m.status === 'WRITTEN_OFF').length,
        totalExpenseInr: Math.round(totalMaintenanceExpense * 100) / 100,
      },
      occupancySummary: {
        floors: occupancy.floors,
        zones: occupancy.zones,
        overallOccupancyPercentage: occupancy.overallOccupancyPercentage,
      },
      collectionSummary: {
        totalCollections: this.collections.length,
        publishedCollections: publishedCollections.length,
        totalLinkedBooks: publishedCollections.reduce((sum, c) => sum + c.items.length, 0),
        departmentsCovered: new Set(publishedCollections.map((c) => c.departmentId)).size,
      },
    };
  }

  // ==================== STUDENT SELF-SERVICE ====================

  async getStudentDashboard(): Promise<StudentDashboardData> {
    const user = this.requireRole('STUDENT');
    await this.delay();
    this.recalculateDerivedMetrics();
    const student = this.students.find((s) => s.id === user.id)!;
    const myLoans = this.loans.filter((l) => l.studentInternalId === user.id);
    const currentLoans = myLoans.filter((l) => l.status !== 'RETURNED');
    const myReservations = this.reservations
      .filter((r) => r.studentInternalId === user.id)
      .sort((a, b) => b.reservedAt.localeCompare(a.reservedAt));
    const activeReservations = myReservations.filter(
      (r) => r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP'
    );
    const upcomingSeatBookings = this.seatBookings.filter(
      (b) => b.studentInternalId === user.id && (b.status === 'CONFIRMED' || b.status === 'CHECKED_IN')
    );
    const pendingFines = this.fines
      .filter(
        (f) =>
          f.studentInternalId === user.id &&
          (f.status === 'PENDING' || f.status === 'PARTIALLY_PAID')
      )
      .map((f) => this.hydrateFine(f));

    const recommendedCollections = this.collections
      .filter(
        (c) =>
          c.status === 'PUBLISHED' &&
          (c.departmentName === student.department || c.semester === student.semester)
      )
      .map((c) => this.hydrateCollection(c))
      .slice(0, 4);

    const occupancy = this.buildOccupancyOverviewSync();

    const recentActivity = [
      ...myLoans.slice(0, 3).map((l) => ({
        id: `act-${l.id}`,
        type: (l.status === 'RETURNED' ? 'RETURN' : 'LOAN') as 'LOAN' | 'RETURN',
        title: l.status === 'RETURNED' ? `Returned "${l.bookTitle}"` : `Borrowed "${l.bookTitle}"`,
        detail:
          l.status === 'RETURNED'
            ? `Copy ${l.accessionNumber} returned on ${l.returnDate}`
            : `Due on ${l.dueDate} · Copy ${l.accessionNumber}`,
        timestamp: l.returnDate || l.issueDate,
      })),
      ...activeReservations.slice(0, 2).map((r) => ({
        id: `act-${r.id}`,
        type: 'RESERVATION' as const,
        title:
          r.status === 'READY_FOR_PICKUP'
            ? `Ready for pickup: "${r.bookTitle}"`
            : `Queued (#${r.queuePosition}) for "${r.bookTitle}"`,
        detail:
          r.status === 'READY_FOR_PICKUP'
            ? `Copy ${r.allocatedAccessionNumber} held until ${r.pickupExpiryDate?.slice(0, 10)}`
            : `Joined waitlist on ${r.reservedAt.slice(0, 10)}`,
        timestamp: r.reservedAt.slice(0, 10),
      })),
      ...upcomingSeatBookings.slice(0, 2).map((b) => ({
        id: `act-${b.id}`,
        type: 'SEAT_BOOKING' as const,
        title:
          b.status === 'CHECKED_IN'
            ? `Checked In at Seat ${b.seatCode}`
            : `Study Seat ${b.seatCode} Reserved`,
        detail: `${b.zone} · ${b.bookingDate} (${b.startTime}–${b.endTime})`,
        timestamp: b.bookingDate,
      })),
    ].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    return {
      student,
      policy: { ...this.policy },
      currentLoans,
      activeReservations,
      reservationHistory: myReservations,
      upcomingSeatBookings,
      pendingFines,
      recommendedCollections,
      occupancySnapshot: {
        availableSeats: occupancy.availableSeats,
        occupiedSeats: occupancy.occupiedSeats,
        reservedSeats: occupancy.reservedSeats,
        totalSeats: occupancy.totalSeats,
        occupancyPercentage: occupancy.overallOccupancyPercentage,
        quietestZone: occupancy.quietZones[0]?.zoneName || 'PG Research Pavilion',
      },
      recentActivity,
    };
  }

  async renewStudentLoan(loanId: string): Promise<Loan> {
    const user = this.requireRole('STUDENT');
    await this.delay();
    this.recalculateDerivedMetrics();
    const loan = this.loans.find((l) => l.id === loanId && l.studentInternalId === user.id);
    if (!loan) {
      throw new ApiClientError({
        status: 404,
        code: 'LOAN_NOT_FOUND',
        message: 'Loan record not found.',
      });
    }
    const eligibility = evaluateLoanRenewal(loan, this.policy, '2026-12-09');
    if (!eligibility.canRenew) {
      throw new ApiClientError({
        status: 400,
        code: 'RENEWAL_NOT_ELIGIBLE',
        message: eligibility.reason || 'This loan cannot be renewed.',
      });
    }
    loan.dueDate = eligibility.nextDueDate;
    loan.renewalCount = eligibility.renewalsUsed + 1;
    this.recalculateDerivedMetrics();
    return { ...loan };
  }

  async getStudentMyLoans(): Promise<Loan[]> {
    const user = this.requireRole('STUDENT');
    await this.delay();
    this.recalculateDerivedMetrics();
    return this.loans.filter((l) => l.studentInternalId === user.id && l.status !== 'RETURNED');
  }

  async getStudentHistory(): Promise<{ loans: Loan[]; seatBookings: SeatBooking[] }> {
    const user = this.requireRole('STUDENT');
    await this.delay();
    this.recalculateDerivedMetrics();
    return {
      loans: this.loans.filter((l) => l.studentInternalId === user.id),
      seatBookings: this.seatBookings.filter((b) => b.studentInternalId === user.id),
    };
  }

  async getStudentReservations(): Promise<Reservation[]> {
    const user = this.requireRole('STUDENT');
    await this.delay();
    this.recalculateDerivedMetrics();
    return this.reservations.filter((r) => r.studentInternalId === user.id);
  }

  async getStudentSeatBookings(): Promise<SeatBooking[]> {
    const user = this.requireRole('STUDENT');
    await this.delay();
    return this.seatBookings.filter((b) => b.studentInternalId === user.id);
  }

  async getStudentFines(): Promise<Fine[]> {
    const user = this.requireRole('STUDENT');
    await this.delay();
    return this.fines.filter((f) => f.studentInternalId === user.id).map((f) => this.hydrateFine(f));
  }

  async getStudentProfile(): Promise<Student> {
    const user = this.requireRole('STUDENT');
    await this.delay();
    this.recalculateDerivedMetrics();
    return this.students.find((s) => s.id === user.id)!;
  }

  async updateStudentProfile(
    payload: Pick<Student, 'fullName' | 'department' | 'course' | 'semester' | 'phone'> &
      Partial<Pick<Student, 'programme' | 'academicYear' | 'admissionYear' | 'address'>>
  ): Promise<Student> {
    const user = this.requireRole('STUDENT');
    await this.delay(130);
    const idx = this.students.findIndex((s) => s.id === user.id);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Profile not found.' });
    }
    if (!isValidIndianMobile(payload.phone)) {
      throw new ApiClientError({
        status: 400,
        code: 'INVALID_PHONE',
        message: 'Enter a valid Indian mobile number (+91 followed by 10 digits starting with 6–9).',
      });
    }
    if (payload.address && !isValidIndianPinCode(payload.address.pinCode)) {
      throw new ApiClientError({
        status: 400,
        code: 'INVALID_PIN_CODE',
        message: 'Enter a valid 6-digit Indian PIN code.',
      });
    }
    // Student ID, email, and role cannot be modified by student
    this.students[idx] = {
      ...this.students[idx],
      fullName: payload.fullName.trim(),
      department: payload.department,
      programme: payload.programme?.trim() || this.students[idx].programme,
      course: payload.course.trim(),
      semester: payload.semester,
      academicYear: payload.academicYear || this.students[idx].academicYear,
      admissionYear: payload.admissionYear || this.students[idx].admissionYear,
      phone: normalizeIndianMobile(payload.phone),
      address: payload.address ?? this.students[idx].address,
    };
    this.saveSession(this.toStudentAuthUser(this.students[idx]));
    return this.students[idx];
  }
}

export const demoEngine = new ReadoraDemoEngine();
