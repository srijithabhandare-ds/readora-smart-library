import React, { useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AdminSidebar } from '../navigation/AdminSidebar';
import { DemoBanner } from './DemoBanner';
import { Header } from './Header';
import { OraAssistantWidget } from '../ora/OraAssistantWidget';

const ADMIN_ROUTE_TITLES: Record<string, string> = {
  '/admin/dashboard': 'Library Operations Overview',
  '/admin/books': 'Book Inventory',
  '/admin/books/add': 'Add Catalog Book',
  '/admin/students': 'Student Directory',
  '/admin/academics': 'Academics, Faculty & Course Collections',
  '/admin/circulation': 'Circulation Desk',
  '/admin/reservations': 'Reservation Queue',
  '/admin/occupancy': 'Live Library Occupancy Map',
  '/admin/study-spaces': 'Study Space Management',
  '/admin/fines': 'INR Fines & Payment Ledger',
  '/admin/maintenance': 'Condition & Maintenance',
  '/admin/reports': 'Reports & Analytics',
  '/admin/settings': 'Library Policies & Settings',
};

function resolveAdminTitle(pathname: string): string {
  if (ADMIN_ROUTE_TITLES[pathname]) return ADMIN_ROUTE_TITLES[pathname];
  if (pathname.startsWith('/admin/books/')) return 'Book Record & Physical Copies';
  if (pathname.startsWith('/admin/students/')) return 'Student Profile & Loans';
  return 'Administrator Portal';
}

export function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const pageTitle = resolveAdminTitle(pathname);

  const adminAlerts = useMemo(
    () => [
      {
        id: 'al-overdue',
        title: 'Overdue loans require follow-up',
        detail: 'Review active overdue records and accrued fines.',
        to: '/admin/fines',
      },
      {
        id: 'al-queue',
        title: 'Reservation waitlist active',
        detail: 'Check ready-for-pickup holds and FIFO queue positions.',
        to: '/admin/reservations',
      },
      {
        id: 'al-maint',
        title: 'Copies awaiting inspection',
        detail: 'Verify damaged or under-repair book copies.',
        to: '/admin/maintenance',
      },
    ],
    []
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4EF]">
      <DemoBanner />
      <div className="flex flex-1 min-h-0">
        <AdminSidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            title={pageTitle}
            onOpenMobileMenu={() => setMobileOpen(true)}
            searchTargetPath="/admin/books"
            searchPlaceholder="Search books by title, author, ISBN..."
            alerts={adminAlerts}
          />
          <main className="flex-1 px-4 pt-6 pb-20 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1360px]">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
      <OraAssistantWidget pageTitle={pageTitle} />
    </div>
  );
}
