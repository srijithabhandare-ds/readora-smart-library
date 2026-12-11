import React, { useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { FacultySidebar } from '../navigation/FacultySidebar';
import { DemoBanner } from './DemoBanner';
import { Header } from './Header';
import { OraAssistantWidget } from '../ora/OraAssistantWidget';

const FACULTY_ROUTE_TITLES: Record<string, string> = {
  '/faculty/dashboard': 'Faculty Overview',
  '/faculty/courses': 'My Assigned Courses',
  '/faculty/collections': 'Course Reading Collections',
  '/faculty/catalog': 'Library Catalog Reference',
};

export function FacultyLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const pageTitle = FACULTY_ROUTE_TITLES[pathname] || 'Faculty Portal';

  const facultyAlerts = useMemo(
    () => [
      {
        id: 'fac-draft',
        title: 'Review draft reading lists',
        detail: 'Publish pending semester reading collections so enrolled students can discover them.',
        to: '/faculty/collections',
      },
      {
        id: 'fac-courses',
        title: 'Assigned courses for AY 2026-27',
        detail: 'Inspect syllabus courses and check copy availability across library stacks.',
        to: '/faculty/courses',
      },
    ],
    []
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4EF]">
      <DemoBanner />
      <div className="flex flex-1 min-h-0">
        <FacultySidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            title={pageTitle}
            onOpenMobileMenu={() => setMobileOpen(true)}
            searchTargetPath="/faculty/catalog"
            searchPlaceholder="Search library catalog..."
            alerts={facultyAlerts}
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
