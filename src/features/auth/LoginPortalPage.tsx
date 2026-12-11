import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, GraduationCap, Shield } from 'lucide-react';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { DemoBanner } from '../../components/layout/DemoBanner';

export function LoginPortalPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4EF]">
      <DemoBanner />
      <header className="border-b border-[#E5E3DC] bg-white">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <Link to="/">
            <BrandLogo />
          </Link>
          <Link to="/" className="text-sm font-medium text-[#5C615D] hover:text-[#172B3A]">
            Back to Home
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-5xl">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-[#172B3A]">Sign In to READORA</h1>
            <p className="mt-2 text-sm text-[#5C615D]">
              Select your institutional role to continue to the appropriate university library
              portal.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-md border border-[#E5E3DC] bg-white p-7">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#172B3A] text-white">
                  <Shield className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-[#172B3A]">Administrator Portal</h2>
                <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
                  For university librarians and circulation staff managing inventory, live floor
                  occupancy, courses, INR fines, and institutional policies.
                </p>
              </div>
              <Link
                to="/admin/login"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#172B3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E384B] transition-colors"
              >
                <span>Admin Login</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-md border border-[#E5E3DC] bg-white p-7">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#213A44] text-white">
                  <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-[#172B3A]">Faculty Portal</h2>
                <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
                  For professors and lecturers curating semester-wise course reading collections and
                  prescribed library books for their classes.
                </p>
              </div>
              <Link
                to="/faculty/login"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#213A44] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#172B3A] transition-colors"
              >
                <span>Faculty Login</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-md border border-[#E5E3DC] bg-white p-7">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#E8EFEA] text-[#55796F]">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-[#172B3A]">Student Portal</h2>
                <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
                  For students exploring the catalog, course reading lists, live reading hall
                  occupancy, study seat bookings, and INR fine receipts.
                </p>
              </div>
              <div className="mt-6 space-y-2.5">
                <Link
                  to="/student/login"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#55796F] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#46665D] transition-colors"
                >
                  <span>Student Login</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/student/register"
                  className="block w-full text-center text-xs font-medium text-[#5C615D] hover:text-[#172B3A]"
                >
                  First time here? Register a Student Account
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
