import React, { useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { StudentSidebar } from '../navigation/StudentSidebar';
import { DemoBanner } from './DemoBanner';
import { Header } from './Header';
import { OraAssistantWidget } from '../ora/OraAssistantWidget';

const STUDENT_ROUTE_TITLES: Record<string, string> = {
  '/student/dashboard': 'Student Home',
  '/student/catalog': 'Digital Library Catalog',
  '/student/collections': 'Course Reading Collections',
  '/student/my-books': 'My Borrowed Books',
  '/student/reservations': 'My Reservations',
  '/student/occupancy': 'Live Library Occupancy Map',
  '/student/study-spaces': 'Study Space Booking',
  '/student/fines': 'My Fines & INR Receipts',
  '/student/history': 'Borrowing & Booking History',
  '/student/profile': 'My Profile',
};

function resolveStudentTitle(pathname: string): string {
  if (STUDENT_ROUTE_TITLES[pathname]) return STUDENT_ROUTE_TITLES[pathname];
  if (pathname.startsWith('/student/books/')) return 'Book Details';
  if (pathname.startsWith('/student/collections/')) return 'Course Reading Collection';
  return 'Student Portal';
}

export function StudentLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const pageTitle = resolveStudentTitle(pathname);

  const studentAlerts = useMemo(
    () => [
      {
        id: 'st-res',
        title: 'Check reservation pickup deadlines',
        detail: 'View books allocated to you in the waiting queue.',
        to: '/student/reservations',
      },
      {
        id: 'st-books',
        title: 'Track upcoming book due dates',
        detail: 'Review remaining loan days to avoid overdue fines.',
        to: '/student/my-books',
      },
    ],
    []
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4EF]">
      <DemoBanner />
      <div className="flex flex-1 min-h-0">
        <StudentSidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            title={pageTitle}
            onOpenMobileMenu={() => setMobileOpen(true)}
            searchTargetPath="/student/catalog"
            searchPlaceholder="Search library catalog..."
            alerts={studentAlerts}
          />
          <main className="flex-1 px-4 pt-6 pb-20 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1280px]">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
      <OraAssistantWidget pageTitle={pageTitle} />
    </div>
  );
}
