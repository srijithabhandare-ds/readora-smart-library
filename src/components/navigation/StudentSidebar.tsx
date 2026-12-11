import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Armchair,
  BookOpen,
  BookOpenCheck,
  Clock,
  History,
  Home,
  Library,
  MapPin,
  ReceiptText,
  UserCircle,
  X,
} from 'lucide-react';
import { BrandLogo } from '../layout/BrandLogo';

const STUDENT_NAV_ITEMS = [
  { to: '/student/dashboard', label: 'Home', icon: Home },
  { to: '/student/catalog', label: 'Browse Books', icon: Library },
  { to: '/student/collections', label: 'Reading Lists', icon: BookOpenCheck },
  { to: '/student/my-books', label: 'My Books', icon: BookOpen },
  { to: '/student/reservations', label: 'Reservations', icon: Clock },
  { to: '/student/occupancy', label: 'Live Occupancy', icon: MapPin },
  { to: '/student/study-spaces', label: 'Study Spaces', icon: Armchair },
  { to: '/student/fines', label: 'Fines & Receipts', icon: ReceiptText },
  { to: '/student/history', label: 'History', icon: History },
  { to: '/student/profile', label: 'My Profile', icon: UserCircle },
];

interface StudentSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function StudentSidebar({ mobileOpen, onCloseMobile }: StudentSidebarProps) {
  const content = (
    <div className="flex h-full flex-col border-r border-[#E5E3DC] bg-white text-[#262B2D]">
      <div className="flex h-16 items-center justify-between border-b border-[#E5E3DC] px-5">
        <NavLink to="/student/dashboard" onClick={onCloseMobile}>
          <BrandLogo />
        </NavLink>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded p-1.5 text-[#828782] hover:bg-[#F5F4EF] lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 pt-4 pb-2">
        <p className="text-[11px] font-medium tracking-wider text-[#55796F] uppercase">
          Student Portal
        </p>
      </div>

      <nav aria-label="Student navigation" className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
        {STUDENT_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#E8EFEA] text-[#172B3A]'
                    : 'text-[#5C615D] hover:bg-[#F5F4EF] hover:text-[#172B3A]'
                }`
              }
            >
              <Icon
                className="h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-[#E5E3DC] px-5 py-4 text-xs text-[#828782]">
        <p className="font-medium text-[#262B2D]">University Library Desk</p>
        <p className="mt-0.5">Mon–Sat · 08:00 AM – 09:00 PM IST</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:block">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#172B3A]/45"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw]">{content}</aside>
        </div>
      )}
    </>
  );
}
