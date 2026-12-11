import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  BookOpenCheck,
  GraduationCap,
  LayoutDashboard,
  Library,
  X,
} from 'lucide-react';
import { BrandLogo } from '../layout/BrandLogo';

const FACULTY_NAV_ITEMS = [
  { to: '/faculty/dashboard', label: 'Faculty Overview', icon: LayoutDashboard },
  { to: '/faculty/courses', label: 'Assigned Courses', icon: GraduationCap },
  { to: '/faculty/collections', label: 'Reading Collections', icon: BookOpenCheck },
  { to: '/faculty/catalog', label: 'Library Catalog', icon: Library },
];

interface FacultySidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function FacultySidebar({ mobileOpen, onCloseMobile }: FacultySidebarProps) {
  const content = (
    <div className="flex h-full flex-col bg-[#213A44] text-[#F5F4EF]">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <NavLink to="/faculty/dashboard" onClick={onCloseMobile}>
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
          Faculty Portal
        </p>
      </div>

      <nav aria-label="Faculty navigation" className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
        {FACULTY_NAV_ITEMS.map((item) => {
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

      <div className="border-t border-white/10 px-5 py-4 text-xs text-[#F5F4EF]/65">
        <p className="font-medium text-[#F5F4EF]/90">Course Reading Workspace</p>
        <p className="mt-0.5">Academic Year 2026-27 · IST</p>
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
