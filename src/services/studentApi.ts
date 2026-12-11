import type {
  Fine,
  IndianAddress,
  LibraryPolicy,
  Loan,
  OccupancyOverview,
  PageResponse,
  QueryParams,
  ReadingCollection,
  Reservation,
  SeatBooking,
  Student,
  StudentDashboardData,
} from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export interface CreateStudentPayload {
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
}

export interface StudentDetailResponse {
  student: Student;
  activeLoans: Loan[];
  borrowingHistory: Loan[];
  fines: Fine[];
  reservations: Reservation[];
}

export const studentApi = {
  async list(params: QueryParams = {}, signal?: AbortSignal): Promise<PageResponse<Student>> {
    if (IS_DEMO_MODE) return demoEngine.getStudents(params);
    return apiRequest<PageResponse<Student>>('/admin/students', { params, signal });
  },

  async getById(id: string, signal?: AbortSignal): Promise<StudentDetailResponse> {
    if (IS_DEMO_MODE) return demoEngine.getStudentDetail(id);
    return apiRequest<StudentDetailResponse>(`/admin/students/${encodeURIComponent(id)}`, {
      signal,
    });
  },

  async create(payload: CreateStudentPayload): Promise<Student> {
    if (IS_DEMO_MODE) return demoEngine.createStudent(payload);
    return apiRequest<Student>('/admin/students', { method: 'POST', body: payload });
  },

  async update(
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
    if (IS_DEMO_MODE) return demoEngine.updateStudent(id, payload);
    return apiRequest<Student>(`/admin/students/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
    });
  },

  async getMyDashboard(signal?: AbortSignal): Promise<StudentDashboardData> {
    if (IS_DEMO_MODE) return demoEngine.getStudentDashboard();
    const [profile, loans, reservations, fines, seatBookings, collections, occupancy, policy] =
      await Promise.all([
        apiRequest<Student>('/student/me/profile', { signal }),
        apiRequest<Loan[]>('/student/me/loans', { signal }),
        apiRequest<Reservation[]>('/student/me/reservations', { signal }),
        apiRequest<Fine[]>('/student/me/fines', { signal }),
        apiRequest<SeatBooking[]>('/student/me/seat-bookings', { signal }),
        apiRequest<ReadingCollection[]>('/student/collections', { signal }),
        apiRequest<OccupancyOverview>('/occupancy/overview', { signal }),
        apiRequest<LibraryPolicy>('/policies', { signal }),
      ]);
    return {
      student: profile,
      policy,
      currentLoans: loans.filter((l) => l.status !== 'RETURNED'),
      activeReservations: reservations.filter(
        (r) => r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP'
      ),
      reservationHistory: reservations,
      upcomingSeatBookings: seatBookings.filter(
        (b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN'
      ),
      pendingFines: fines.filter((f) => f.status === 'PENDING' || f.status === 'PARTIALLY_PAID'),
      recommendedCollections: collections.slice(0, 4),
      occupancySnapshot: {
        availableSeats: occupancy.availableSeats,
        occupiedSeats: occupancy.occupiedSeats,
        reservedSeats: occupancy.reservedSeats,
        totalSeats: occupancy.totalSeats,
        occupancyPercentage: occupancy.overallOccupancyPercentage,
        quietestZone: occupancy.quietZones[0]?.zoneName || 'Quiet Reading Wing',
      },
      recentActivity: [],
    };
  },

  async getMyProfile(signal?: AbortSignal): Promise<Student> {
    if (IS_DEMO_MODE) return demoEngine.getStudentProfile();
    return apiRequest<Student>('/student/me/profile', { signal });
  },

  async updateMyProfile(
    payload: Pick<Student, 'fullName' | 'department' | 'course' | 'semester' | 'phone'> &
      Partial<Pick<Student, 'programme' | 'academicYear' | 'admissionYear' | 'address'>>
  ): Promise<Student> {
    if (IS_DEMO_MODE) return demoEngine.updateStudentProfile(payload);
    return apiRequest<Student>('/student/me/profile', { method: 'PUT', body: payload });
  },

  async getMyLoans(signal?: AbortSignal): Promise<Loan[]> {
    if (IS_DEMO_MODE) return demoEngine.getStudentMyLoans();
    return apiRequest<Loan[]>('/student/me/loans', { signal });
  },

  async renewMyLoan(loanId: string): Promise<Loan> {
    if (IS_DEMO_MODE) return demoEngine.renewStudentLoan(loanId);
    return apiRequest<Loan>(`/student/me/loans/${encodeURIComponent(loanId)}/renew`, {
      method: 'POST',
    });
  },

  async getMyHistory(signal?: AbortSignal): Promise<{ loans: Loan[]; seatBookings: SeatBooking[] }> {
    if (IS_DEMO_MODE) return demoEngine.getStudentHistory();
    return apiRequest<{ loans: Loan[]; seatBookings: SeatBooking[] }>('/student/me/history', {
      signal,
    });
  },
};
