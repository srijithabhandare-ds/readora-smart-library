import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookMarked, Clock, ShieldCheck, Armchair } from 'lucide-react';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { DemoBanner } from '../../components/layout/DemoBanner';
import { COVER_IMAGES } from '../../utils/indiaConstants';
import { useAuth } from '../../app/providers/AuthProvider';

export function LandingPage() {
  const { user } = useAuth();

  const primaryCtaTo = user
    ? user.role === 'ADMIN'
      ? '/admin/dashboard'
      : user.role === 'FACULTY'
        ? '/faculty/dashboard'
        : '/student/dashboard'
    : '/login';
  const primaryCtaLabel = user ? 'Open Portal' : 'Sign In';

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4EF] text-[#262B2D]">
      <DemoBanner />

      {/* Strict 3-zone top bar contract */}
      <header className="border-b border-[#E5E3DC] bg-white">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandLogo />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C615D]"
          >
            <a href="#capabilities" className="hover:text-[#172B3A] transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#portals" className="hover:text-[#172B3A] transition-colors whitespace-nowrap shrink-0">
              Portals
            </a>
            <Link to="/admin/login" className="hover:text-[#172B3A] transition-colors whitespace-nowrap shrink-0">
              Administrator
            </Link>
            <Link to="/faculty/login" className="hover:text-[#172B3A] transition-colors whitespace-nowrap shrink-0">
              Faculty
            </Link>
            <Link to="/student/login" className="hover:text-[#172B3A] transition-colors whitespace-nowrap shrink-0">
              Student
            </Link>
          </nav>

          <div className="shrink-0">
            <Link
              to={primaryCtaTo}
              className="inline-flex items-center gap-2 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{primaryCtaLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Editorial Hero Section */}
        <section className="border-b border-[#E5E3DC] bg-white">
          <div className="mx-auto grid max-w-[1360px] grid-cols-1 items-stretch gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-medium tracking-wider text-[#55796F] uppercase">
                Smart University Library System · India Edition
              </p>
              <h1 className="mt-3 text-4xl font-bold leading-[1.12] text-[#172B3A] sm:text-5xl">
                A Smarter Way to Discover, Borrow &amp; Manage Books.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5C615D]">
                READORA unifies physical catalog copy tracking, faculty-curated course reading
                collections, live study hall occupancy, FIFO reservation queues, and INR fine
                management into one institutional platform for Indian universities and colleges.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/student/login"
                  className="inline-flex items-center gap-2 rounded-md bg-[#172B3A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1E384B] transition-colors whitespace-nowrap"
                >
                  <span>Student Portal</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/faculty/login"
                  className="inline-flex items-center gap-2 rounded-md border border-[#172B3A]/25 bg-white px-5 py-2.5 text-sm font-medium text-[#172B3A] hover:bg-[#F5F4EF] transition-colors whitespace-nowrap"
                >
                  <span>Faculty Portal</span>
                </Link>
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-2 rounded-md border border-[#172B3A]/25 bg-white px-5 py-2.5 text-sm font-medium text-[#172B3A] hover:bg-[#F5F4EF] transition-colors whitespace-nowrap"
                >
                  <span>Administrator Portal</span>
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#828782]">
                <span>Copy-Level Inventory</span>
                <span aria-hidden="true">·</span>
                <span>Course Reading Collections</span>
                <span aria-hidden="true">·</span>
                <span>Live Floor Occupancy</span>
                <span aria-hidden="true">·</span>
                <span>INR Fine Receipts</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] overflow-hidden rounded-md border border-[#E5E3DC] bg-[#F5F4EF]">
                <img
                  src={COVER_IMAGES.hero}
                  alt="READORA university library reading hall with oak tables and arched windows"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section id="capabilities" className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-[#172B3A]">
              Designed for Indian University Library Operations
            </h2>
            <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
              Every module enforces institutional policy—linking faculty syllabi to physical copies,
              tracking verified seat check-ins, and maintaining transparent INR payment ledgers.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-md border border-[#E5E3DC] bg-white p-6">
              <BookMarked className="h-5 w-5 text-[#55796F]" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-[#172B3A]">
                Course Reading Lists
              </h3>
              <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
                Faculty curate semester-wise Required, Recommended, and Reference books tied to
                live library shelf locations and copy availability.
              </p>
            </div>

            <div className="rounded-md border border-[#E5E3DC] bg-white p-6">
              <Armchair className="h-5 w-5 text-[#55796F]" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-[#172B3A]">
                Live Library Occupancy
              </h3>
              <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
                Floor-by-floor and zone-wise seat availability powered by verified check-ins and
                active bookings across quiet and collaborative zones.
              </p>
            </div>

            <div className="rounded-md border border-[#E5E3DC] bg-white p-6">
              <Clock className="h-5 w-5 text-[#55796F]" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-[#172B3A]">
                FIFO Reservation Queue
              </h3>
              <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
                When all copies are issued, students join a fair waiting queue. Returned copies in
                good condition allocate automatically in FIFO order.
              </p>
            </div>

            <div className="rounded-md border border-[#E5E3DC] bg-white p-6">
              <ShieldCheck className="h-5 w-5 text-[#55796F]" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-[#172B3A]">
                INR Policies &amp; Receipts
              </h3>
              <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
                Configurable institutional borrowing rules, manual UPI/Cash/NEFT fine settlement
                recording, printable receipts, and IST reporting.
              </p>
            </div>
          </div>
        </section>

        {/* Dedicated Portals Section */}
        <section id="portals" className="border-t border-[#E5E3DC] bg-white">
          <div className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-[#172B3A]">Select Your Institutional Portal</h2>
            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="flex flex-col justify-between rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/50 p-7">
                <div>
                  <p className="text-xs font-medium tracking-wider text-[#55796F] uppercase">
                    Library Staff &amp; Librarians
                  </p>
                  <h3 className="mt-2 text-xl font-semibold text-[#172B3A]">
                    Administrator Portal
                  </h3>
                  <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
                    Manage catalog copies, circulation, live floor occupancy check-ins, academic
                    departments and courses, manual INR fine settlements, and reports.
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#E5E3DC] pt-5">
                  <span className="text-xs text-[#828782]">Staff accounts only</span>
                  <Link
                    to="/admin/login"
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] transition-colors whitespace-nowrap"
                  >
                    <span>Admin Login</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/50 p-7">
                <div>
                  <p className="text-xs font-medium tracking-wider text-[#55796F] uppercase">
                    Professors &amp; Course Instructors
                  </p>
                  <h3 className="mt-2 text-xl font-semibold text-[#172B3A]">Faculty Portal</h3>
                  <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
                    View assigned courses, create and publish semester reading collections, tag
                    prescribed textbooks, and monitor catalog copy availability for students.
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#E5E3DC] pt-5">
                  <span className="text-xs text-[#828782]">Assigned course faculty</span>
                  <Link
                    to="/faculty/login"
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#213A44] px-4 py-2 text-sm font-medium text-white hover:bg-[#172B3A] transition-colors whitespace-nowrap"
                  >
                    <span>Faculty Login</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/50 p-7">
                <div>
                  <p className="text-xs font-medium tracking-wider text-[#55796F] uppercase">
                    Enrolled University Members
                  </p>
                  <h3 className="mt-2 text-xl font-semibold text-[#172B3A]">Student Portal</h3>
                  <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
                    Browse the catalog and course reading lists, check live floor occupancy, book
                    study seats, join reservation queues, and view INR payment receipts.
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E3DC] pt-5">
                  <Link
                    to="/student/register"
                    className="text-sm font-medium text-[#55796F] hover:text-[#172B3A] underline underline-offset-4"
                  >
                    Register Account
                  </Link>
                  <Link
                    to="/student/login"
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#55796F] px-4 py-2 text-sm font-medium text-white hover:bg-[#46665D] transition-colors whitespace-nowrap"
                  >
                    <span>Student Login</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E3DC] bg-[#F5F4EF]">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-[#828782] sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} READORA – Smart University Library System.</p>
          <div className="flex items-center gap-5">
            <Link to="/admin/login" className="hover:text-[#172B3A]">
              Administrator Login
            </Link>
            <Link to="/faculty/login" className="hover:text-[#172B3A]">
              Faculty Login
            </Link>
            <Link to="/student/login" className="hover:text-[#172B3A]">
              Student Login
            </Link>
            <Link to="/student/register" className="hover:text-[#172B3A]">
              Student Registration
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
