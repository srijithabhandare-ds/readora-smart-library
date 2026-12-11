export type UserRole = 'ADMIN' | 'FACULTY' | 'STUDENT';

export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export type CopyStatus = 'AVAILABLE' | 'ISSUED' | 'DAMAGED' | 'LOST' | 'UNDER_REPAIR';

export type CopyCondition = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'DAMAGED';

export type LoanStatus = 'ACTIVE' | 'RETURNED' | 'OVERDUE';

export type ReservationStatus =
  | 'WAITING'
  | 'READY_FOR_PICKUP'
  | 'FULFILLED'
  | 'CANCELLED'
  | 'EXPIRED';

export type SeatOccupancyStatus = 'AVAILABLE' | 'RESERVED' | 'OCCUPIED' | 'UNAVAILABLE';
export type SeatStatus = SeatOccupancyStatus | 'BOOKED';

export type SeatBookingStatus = 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED';

export type FineStatus = 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'WAIVED';

export type PaymentMethod = 'UPI' | 'CASH' | 'NEFT' | 'IMPS' | 'BANK_TRANSFER' | 'OTHER';

export type ReadingCategory =
  | 'REQUIRED_READING'
  | 'RECOMMENDED_READING'
  | 'REFERENCE_MATERIAL'
  | 'ADDITIONAL_READING';

export type CollectionStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type MaintenanceStatus =
  | 'REPORTED'
  | 'AWAITING_INSPECTION'
  | 'UNDER_REPAIR'
  | 'REPAIRED'
  | 'WRITTEN_OFF';

export type MaintenanceIssueType =
  | 'TORN_PAGES'
  | 'WATER_DAMAGE'
  | 'BROKEN_SPINE'
  | 'MISSING_PAGES'
  | 'LOST_COPY'
  | 'BARCODE_DAMAGE'
  | 'OTHER';

export type OverdueRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface IndianAddress {
  houseBuilding: string;
  street: string;
  area: string;
  city: string;
  district: string;
  stateUt: string;
  pinCode: string;
  country: 'India';
}

export interface AuthUser {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  studentId?: string;
  facultyId?: string;
  department?: string;
  programme?: string;
  course?: string;
  semester?: number;
  academicYear?: string;
  phone?: string;
  staffTitle?: string;
  designation?: string;
  accountStatus: AccountStatus;
}

export interface Student {
  id: string;
  studentId: string;
  fullName: string;
  email: string;
  department: string;
  programme: string;
  course: string;
  semester: number;
  academicYear: string;
  admissionYear: number;
  phone: string;
  address?: IndianAddress;
  registrationDate: string;
  accountStatus: AccountStatus;
  activeLoansCount: number;
  totalBorrowedCount: number;
  pastOverdueCount: number;
  currentOverdueCount: number;
  outstandingFines: number;
  overdueRisk: OverdueRiskLevel;
}

export interface Faculty {
  id: string;
  facultyId: string;
  fullName: string;
  email: string;
  department: string;
  designation: string;
  phone: string;
  assignedCourseIds: string[];
  joinedDate: string;
  accountStatus: AccountStatus;
}

export interface AdminAccount {
  id: string;
  fullName: string;
  email: string;
  staffTitle: string;
  phone?: string;
  createdAt: string;
  accountStatus: AccountStatus;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  headOfDepartment?: string;
}

export interface DegreeProgramme {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  departmentName: string;
  totalSemesters: number;
  isCustom?: boolean;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  departmentId: string;
  departmentName: string;
  programmeId: string;
  programmeName: string;
  semester: number;
  academicYear: string;
  assignedFacultyId?: string;
  assignedFacultyName?: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  courseId: string;
  courseTitle: string;
  departmentName: string;
  semester: number;
  assignedFacultyId?: string;
  assignedFacultyName?: string;
}

export interface ReadingCollectionItem {
  id: string;
  collectionId: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  bookIsbn: string;
  category: ReadingCategory;
  facultyNotes?: string;
  availableCopies: number;
  totalCopies: number;
  shelfLocation: string;
  addedAt: string;
}

export interface ReadingCollection {
  id: string;
  title: string;
  departmentId: string;
  departmentName: string;
  programmeId: string;
  programmeName: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  subjectId?: string;
  subjectName: string;
  semester: number;
  academicYear: string;
  facultyId: string;
  facultyCode: string;
  facultyName: string;
  description: string;
  status: CollectionStatus;
  items: ReadingCollectionItem[];
  createdAt: string;
  updatedAt: string;
}

export interface BookCopy {
  id: string;
  bookId: string;
  accessionNumber: string;
  condition: CopyCondition;
  status: CopyStatus;
  shelfLocation: string;
  acquiredDate: string;
  lastInspectedAt?: string;
}

export interface Book {
  id: string;
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  category: string;
  publicationYear: number;
  description: string;
  coverImageUrl?: string;
  totalCopies: number;
  availableCopies: number;
  issuedCopies: number;
  waitingQueueCount: number;
  copies?: BookCopy[];
}

export interface Loan {
  id: string;
  bookId: string;
  bookTitle: string;
  bookIsbn: string;
  copyId: string;
  accessionNumber: string;
  studentInternalId: string;
  studentId: string;
  studentName: string;
  studentDepartment: string;
  studentSemester?: number;
  issuedBy: string;
  issueDate: string;
  dueDate: string;
  returnDate?: string;
  status: LoanStatus;
  renewalCount?: number;
  overdueDays: number;
  accruedFine: number;
  returnCondition?: CopyCondition;
}

export interface Reservation {
  id: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  bookIsbn: string;
  studentInternalId: string;
  studentId: string;
  studentName: string;
  reservedAt: string;
  queuePosition: number | null;
  status: ReservationStatus;
  allocatedCopyId?: string;
  allocatedAccessionNumber?: string;
  pickupExpiryDate?: string;
  notifiedAt?: string;
}

export interface BuildingFloor {
  id: string;
  buildingName: string;
  floorName: string;
  levelNumber: number;
  description: string;
}

export interface LibraryZone {
  id: string;
  floorId: string;
  floorName: string;
  name: string;
  category: 'QUIET_STUDY' | 'SILENT_CARREL' | 'COLLABORATIVE' | 'DIGITAL_RESEARCH';
  isQuietZone: boolean;
}

export interface StudySeat {
  id: string;
  seatCode: string;
  buildingName: string;
  floorId: string;
  floor: string;
  zoneId: string;
  zone: string;
  seatCategory: 'READING_DESK' | 'SILENT_CARREL' | 'GROUP_TABLE' | 'RESEARCH_TERMINAL';
  hasPowerOutlet: boolean;
  isQuietZone: boolean;
  status: SeatOccupancyStatus;
  currentOccupantName?: string;
  currentBookingId?: string;
}

export interface SeatTimeSlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
}

export interface SeatBooking {
  id: string;
  seatId: string;
  seatCode: string;
  buildingName: string;
  floorId: string;
  floor: string;
  zoneId: string;
  zone: string;
  studentInternalId: string;
  studentId: string;
  studentName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: SeatBookingStatus;
  checkedInAt?: string;
  checkedOutAt?: string;
  checkedInBy?: string;
  createdAt: string;
}

export interface ZoneOccupancyMetric {
  zoneId: string;
  zoneName: string;
  floorId: string;
  floorName: string;
  isQuietZone: boolean;
  totalSeats: number;
  availableSeats: number;
  reservedSeats: number;
  occupiedSeats: number;
  unavailableSeats: number;
  occupancyPercentage: number;
}

export interface FloorOccupancyMetric {
  floorId: string;
  buildingName: string;
  floorName: string;
  levelNumber: number;
  totalSeats: number;
  availableSeats: number;
  reservedSeats: number;
  occupiedSeats: number;
  unavailableSeats: number;
  occupancyPercentage: number;
}

export interface PeakHourMetric {
  hourLabel: string;
  startTime: string;
  verifiedOccupied: number;
  reservedBookings: number;
  occupancyPercentage: number;
}

export interface OccupancyOverview {
  buildingName: string;
  asOfTimestamp: string;
  totalSeats: number;
  availableSeats: number;
  reservedSeats: number;
  occupiedSeats: number;
  unavailableSeats: number;
  overallOccupancyPercentage: number;
  floors: FloorOccupancyMetric[];
  zones: ZoneOccupancyMetric[];
  busyZones: ZoneOccupancyMetric[];
  quietZones: ZoneOccupancyMetric[];
  peakHours: PeakHourMetric[];
}

export interface FinePayment {
  id: string;
  receiptNumber: string;
  fineId: string;
  studentInternalId: string;
  studentId: string;
  studentName: string;
  studentDepartment: string;
  bookTitle: string;
  accessionNumber: string;
  originalFineAmount: number;
  amountPaid: number;
  pendingAmountAfter: number;
  paymentMethod: PaymentMethod;
  transactionReference: string;
  paymentDate: string;
  recordedBy: string;
  recordedByTitle: string;
  notes?: string;
}

export interface Fine {
  id: string;
  loanId: string;
  bookTitle: string;
  accessionNumber: string;
  studentInternalId: string;
  studentId: string;
  studentName: string;
  studentDepartment?: string;
  overdueDays: number;
  dailyRate: number;
  amount: number;
  paidAmount: number;
  pendingAmount: number;
  status: FineStatus;
  issuedDate: string;
  settledDate?: string;
  settledBy?: string;
  waiverReason?: string;
  lastPaymentMethod?: PaymentMethod;
  lastTransactionRef?: string;
  payments?: FinePayment[];
}

export interface BookConditionHistory {
  id: string;
  copyId: string;
  accessionNumber: string;
  previousCondition: CopyCondition;
  newCondition: CopyCondition;
  previousStatus: CopyStatus;
  newStatus: CopyStatus;
  recordedBy: string;
  recordedAt: string;
  notes: string;
}

export interface MaintenanceRecord {
  id: string;
  bookId: string;
  bookTitle: string;
  copyId: string;
  accessionNumber: string;
  reportedBy: string;
  issueType: MaintenanceIssueType;
  description: string;
  reportDate: string;
  status: MaintenanceStatus;
  repairCostInr?: number;
  resolution?: string;
  completionDate?: string;
  conditionHistory: BookConditionHistory[];
}

export interface LibraryPolicy {
  universityName: string;
  libraryName: string;
  buildingName: string;
  academicYear: string;
  standardBorrowDays: number;
  finePerOverdueDay: number;
  gracePeriodDays: number;
  maxBorrowLimit: number;
  maxRenewals: number;
  reservationPickupHours: number;
  seatBookingDurationMinutes: number;
  dailySeatBookingLimit: number;
  openingTime: string;
  closingTime: string;
  weeklyHolidays: string[];
  academicVacationPeriods: string;
  autoAdjustDueDateForHolidays: boolean;
  currencyCode: 'INR';
  updatedAt: string;
  updatedBy: string;
}

export interface MonthlyMetric {
  month: string;
  borrowed: number;
  returned: number;
  finesCollected: number;
}

export interface CategoryDistributionItem {
  category: string;
  titles: number;
  copies: number;
}

export interface TopBookMetric {
  bookId: string;
  title: string;
  author: string;
  category: string;
  borrowCount: number;
  availableCopies: number;
  totalCopies: number;
}

export interface TopStudentMetric {
  studentInternalId: string;
  studentId: string;
  studentName: string;
  department: string;
  programme: string;
  semester: number;
  borrowCount: number;
  overdueRisk: OverdueRiskLevel;
}

export interface DepartmentBorrowMetric {
  department: string;
  totalLoans: number;
  activeLoans: number;
  overdueLoans: number;
  readingCollections: number;
}

export interface SemesterBorrowMetric {
  semester: string;
  totalLoans: number;
  activeStudents: number;
}

export interface AdminDashboardData {
  stats: {
    totalBookTitles: number;
    totalBookCopies: number;
    availableCopies: number;
    issuedCopies: number;
    registeredStudents: number;
    registeredFaculty: number;
    pendingReservations: number;
    overdueBooks: number;
    outstandingFines: number;
    verifiedOccupiedSeats: number;
    totalOperationalSeats: number;
    occupancyPercentage: number;
    publishedCollections: number;
  };
  monthlyBorrowing: MonthlyMetric[];
  categoryDistribution: CategoryDistributionItem[];
  mostBorrowedBooks: TopBookMetric[];
  mostActiveStudents: TopStudentMetric[];
  recentBorrowing: Loan[];
  upcomingOverdue: Loan[];
  latestReservations: Reservation[];
  latestMaintenance: MaintenanceRecord[];
}

export interface StudentDashboardData {
  student: Student;
  policy: LibraryPolicy;
  currentLoans: Loan[];
  activeReservations: Reservation[];
  reservationHistory: Reservation[];
  upcomingSeatBookings: SeatBooking[];
  pendingFines: Fine[];
  recommendedCollections: ReadingCollection[];
  occupancySnapshot: {
    availableSeats: number;
    occupiedSeats: number;
    reservedSeats: number;
    totalSeats: number;
    occupancyPercentage: number;
    quietestZone: string;
  };
  recentActivity: {
    id: string;
    type: 'LOAN' | 'RETURN' | 'RESERVATION' | 'SEAT_BOOKING' | 'FINE';
    title: string;
    detail: string;
    timestamp: string;
  }[];
}

export interface FacultyDashboardData {
  faculty: Faculty;
  assignedCourses: Course[];
  collections: ReadingCollection[];
  stats: {
    assignedCoursesCount: number;
    publishedCollectionsCount: number;
    draftCollectionsCount: number;
    totalCuratedBooks: number;
    requiredBooksCount: number;
    recommendedBooksCount: number;
  };
}

export interface ReportsBundle {
  monthlyStats: MonthlyMetric[];
  mostBorrowedBooks: TopBookMetric[];
  leastBorrowedBooks: TopBookMetric[];
  mostActiveStudents: TopStudentMetric[];
  departmentBorrowing: DepartmentBorrowMetric[];
  semesterBorrowing: SemesterBorrowMetric[];
  availabilityByCategory: {
    category: string;
    totalCopies: number;
    availableCopies: number;
    issuedCopies: number;
    unavailableCopies: number;
  }[];
  overdueSummary: {
    totalOverdueLoans: number;
    lowRiskMembers: number;
    mediumRiskMembers: number;
    highRiskMembers: number;
  };
  fineSummary: {
    totalAssessed: number;
    totalCollected: number;
    totalPending: number;
    totalWaived: number;
  };
  reservationSummary: {
    waiting: number;
    readyForPickup: number;
    fulfilled: number;
    cancelled: number;
    expired: number;
  };
  maintenanceSummary: {
    reported: number;
    awaitingInspection: number;
    underRepair: number;
    repaired: number;
    writtenOff: number;
    totalExpenseInr: number;
  };
  occupancySummary: {
    floors: FloorOccupancyMetric[];
    zones: ZoneOccupancyMetric[];
    overallOccupancyPercentage: number;
  };
  collectionSummary: {
    totalCollections: number;
    publishedCollections: number;
    totalLinkedBooks: number;
    departmentsCovered: number;
  };
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface QueryParams {
  page?: number;
  size?: number;
  search?: string;
  category?: string;
  availability?: string;
  department?: string;
  course?: string;
  programme?: string;
  semester?: number | string;
  academicYear?: string;
  status?: string;
  paymentStatus?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  fromDate?: string;
  toDate?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface ApiErrorPayload {
  status: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  timestamp?: string;
}
