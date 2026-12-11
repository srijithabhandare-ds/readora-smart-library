import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './providers/AuthProvider';
import { evaluateLoginRouteGuard } from './routingRules';
import type { UserRole } from '../types/domain';
import { LoadingSkeleton } from '../components/feedback/LoadingSkeleton';
import { AdminLayout } from '../components/layout/AdminLayout';
import { FacultyLayout } from '../components/layout/FacultyLayout';
import { StudentLayout } from '../components/layout/StudentLayout';
import { ProtectedRoute } from '../features/auth/ProtectedRoute';
import { LandingPage } from '../features/auth/LandingPage';
import { LoginPortalPage } from '../features/auth/LoginPortalPage';
import { AdminLoginPage } from '../features/auth/AdminLoginPage';
import { FacultyLoginPage } from '../features/auth/FacultyLoginPage';
import { StudentLoginPage } from '../features/auth/StudentLoginPage';
import { StudentRegisterPage } from '../features/auth/StudentRegisterPage';
import { ForbiddenPage, NotFoundPage } from '../features/auth/ErrorPages';

// Admin pages
import { AdminDashboardPage } from '../features/dashboard/AdminDashboardPage';
import { AdminBooksPage } from '../features/books/AdminBooksPage';
import { AdminBookFormPage } from '../features/books/AdminBookFormPage';
import { AdminBookDetailPage } from '../features/books/AdminBookDetailPage';
import { AdminStudentsPage } from '../features/students/AdminStudentsPage';
import { AdminStudentDetailPage } from '../features/students/AdminStudentDetailPage';
import { AdminCirculationPage } from '../features/circulation/AdminCirculationPage';
import { AdminReservationsPage } from '../features/reservations/AdminReservationsPage';
import { AdminStudySpacesPage } from '../features/study-spaces/AdminStudySpacesPage';
import { AdminOccupancyPage } from '../features/occupancy/AdminOccupancyPage';
import { AdminAcademicsPage } from '../features/academics/AdminAcademicsPage';
import { AdminFinesPage } from '../features/fines/AdminFinesPage';
import { AdminMaintenancePage } from '../features/maintenance/AdminMaintenancePage';
import { AdminReportsPage } from '../features/reports/AdminReportsPage';
import { AdminSettingsPage } from '../features/settings/AdminSettingsPage';

// Faculty pages
import { FacultyDashboardPage } from '../features/dashboard/FacultyDashboardPage';
import { FacultyCoursesPage } from '../features/faculty/FacultyCoursesPage';
import { FacultyCollectionsPage } from '../features/collections/FacultyCollectionsPage';

// Student pages
import { StudentDashboardPage } from '../features/dashboard/StudentDashboardPage';
import { StudentCatalogPage } from '../features/books/StudentCatalogPage';
import { StudentBookDetailPage } from '../features/books/StudentBookDetailPage';
import { StudentCollectionsPage } from '../features/collections/StudentCollectionsPage';
import { StudentCollectionDetailPage } from '../features/collections/StudentCollectionDetailPage';
import { StudentMyBooksPage } from '../features/circulation/StudentMyBooksPage';
import { StudentReservationsPage } from '../features/reservations/StudentReservationsPage';
import { StudentStudySpacesPage } from '../features/study-spaces/StudentStudySpacesPage';
import { StudentOccupancyPage } from '../features/occupancy/StudentOccupancyPage';
import { StudentFinesPage } from '../features/fines/StudentFinesPage';
import { StudentHistoryPage } from '../features/history/StudentHistoryPage';
import { StudentProfilePage } from '../features/profile/StudentProfilePage';

function PortalLoginRoute({
  portalRole,
  children,
}: {
  portalRole: UserRole;
  children: React.ReactElement;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from;

  const decision = evaluateLoginRouteGuard({
    userRole: user?.role ?? null,
    portalRole,
    authLoading: loading,
    fromPath,
  });

  if (decision.kind === 'LOADING') {
    return (
      <div className="min-h-screen bg-[#F5F4EF] p-8">
        <div className="mx-auto max-w-5xl">
          <LoadingSkeleton variant="dashboard" />
        </div>
      </div>
    );
  }

  if (decision.kind === 'REDIRECT') {
    return <Navigate to={decision.to} replace />;
  }

  return children;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes & Portal Login Entry Points */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPortalPage />} />
        <Route
          path="/admin/login"
          element={
            <PortalLoginRoute portalRole="ADMIN">
              <AdminLoginPage />
            </PortalLoginRoute>
          }
        />
        <Route
          path="/faculty/login"
          element={
            <PortalLoginRoute portalRole="FACULTY">
              <FacultyLoginPage />
            </PortalLoginRoute>
          }
        />
        <Route
          path="/student/login"
          element={
            <PortalLoginRoute portalRole="STUDENT">
              <StudentLoginPage />
            </PortalLoginRoute>
          }
        />
        <Route
          path="/student/register"
          element={
            <PortalLoginRoute portalRole="STUDENT">
              <StudentRegisterPage />
            </PortalLoginRoute>
          }
        />
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="/404" element={<NotFoundPage />} />

        {/* Convenience Portal Root Redirects */}
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/faculty" element={<Navigate to="/faculty/dashboard" replace />} />
        <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />

        {/* Protected Administrator Portal */}
        <Route element={<ProtectedRoute requiredRole="ADMIN" />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/books" element={<AdminBooksPage />} />
            <Route path="/admin/books/add" element={<AdminBookFormPage />} />
            <Route path="/admin/books/:id" element={<AdminBookDetailPage />} />
            <Route path="/admin/students" element={<AdminStudentsPage />} />
            <Route path="/admin/students/:id" element={<AdminStudentDetailPage />} />
            <Route path="/admin/circulation" element={<AdminCirculationPage />} />
            <Route path="/admin/reservations" element={<AdminReservationsPage />} />
            <Route path="/admin/study-spaces" element={<AdminStudySpacesPage />} />
            <Route path="/admin/occupancy" element={<AdminOccupancyPage />} />
            <Route path="/admin/academics" element={<AdminAcademicsPage />} />
            <Route path="/admin/fines" element={<AdminFinesPage />} />
            <Route path="/admin/maintenance" element={<AdminMaintenancePage />} />
            <Route path="/admin/reports" element={<AdminReportsPage />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />
          </Route>
        </Route>

        {/* Protected Faculty Portal */}
        <Route element={<ProtectedRoute requiredRole="FACULTY" />}>
          <Route element={<FacultyLayout />}>
            <Route path="/faculty/dashboard" element={<FacultyDashboardPage />} />
            <Route path="/faculty/courses" element={<FacultyCoursesPage />} />
            <Route path="/faculty/collections" element={<FacultyCollectionsPage />} />
            <Route path="/faculty/catalog" element={<StudentCatalogPage isFacultyView />} />
          </Route>
        </Route>

        {/* Protected Student Portal */}
        <Route element={<ProtectedRoute requiredRole="STUDENT" />}>
          <Route element={<StudentLayout />}>
            <Route path="/student/dashboard" element={<StudentDashboardPage />} />
            <Route path="/student/catalog" element={<StudentCatalogPage />} />
            <Route path="/student/books/:id" element={<StudentBookDetailPage />} />
            <Route path="/student/collections" element={<StudentCollectionsPage />} />
            <Route path="/student/collections/:id" element={<StudentCollectionDetailPage />} />
            <Route path="/student/my-books" element={<StudentMyBooksPage />} />
            <Route path="/student/reservations" element={<StudentReservationsPage />} />
            <Route path="/student/study-spaces" element={<StudentStudySpacesPage />} />
            <Route path="/student/occupancy" element={<StudentOccupancyPage />} />
            <Route path="/student/fines" element={<StudentFinesPage />} />
            <Route path="/student/history" element={<StudentHistoryPage />} />
            <Route path="/student/profile" element={<StudentProfilePage />} />
          </Route>
        </Route>

        {/* Fallback 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
