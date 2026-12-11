import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Armchair,
  ArrowLeftRight,
  BarChart3,
  BookMarked,
  Clock,
  GraduationCap,
  LayoutDashboard,
  MapPin,
  ReceiptText,
  Settings,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { BrandLogo } from '../layout/BrandLogo';

const ADMIN_NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/books', label: 'Books', icon: BookMarked },
  { to: '/admin/students', label: 'Students', icon: Users },
  { to: '/admin/academics', label: 'Academics & Courses', icon: GraduationCap },
  { to: '/admin/circulation', label: 'Circulation', icon: ArrowLeftRight },
  { to: '/admin/reservations', label: 'Reservations', icon: Clock },
  { to: '/admin/occupancy', label: 'Live Occupancy', icon: MapPin },
  { to: '/admin/study-spaces', label: 'Study Spaces', icon: Armchair },
  { to: '/admin/fines', label: 'Fines & INR Ledger', icon: ReceiptText },
  { to: '/admin/maintenance', label: 'Maintenance', icon: Wrench },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

interface AdminSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({ mobileOpen, onCloseMobile }: AdminSidebarProps) {
  const content = (
    <div className="flex h-full flex-col bg-[#172B3A] text-[#F5F4EF]">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <NavLink to="/admin/dashboard" onClick={onCloseMobile} className="focus-visible:outline-white">
          <BrandLogo inverted />
        </NavLink>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded p-1.5 text-[#F5F4EF]/80 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 pt-4 pb-2">
        <p className="text-[11px] font-medium tracking-wider text-[#A3C1B7] uppercase">
          Administrator Portal
        </p>
      </div>

      <nav aria-label="Administrator navigation" className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#55796F] text-white'
                    : 'text-[#F5F4EF]/80 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 px-5 py-4 text-xs text-[#F5F4EF]/60">
        <p className="font-medium text-[#F5F4EF]/85">READORA Institutional</p>
        <p className="mt-0.5">University Library Operations</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:block">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#172B3A]/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw]">{content}</aside>
        </div>
      )}
    </>
  );
}
