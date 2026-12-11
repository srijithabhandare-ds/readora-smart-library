import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, Search } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useToast } from '../feedback/ToastProvider';

interface HeaderProps {
  title: string;
  onOpenMobileMenu: () => void;
  searchTargetPath: string;
  searchPlaceholder: string;
  alerts?: { id: string; title: string; detail: string; to: string }[];
}

export function Header({
  title,
  onOpenMobileMenu,
  searchTargetPath,
  searchPlaceholder,
  alerts = [],
}: HeaderProps) {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [alertsOpen, setAlertsOpen] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `${searchTargetPath}?search=${encodeURIComponent(trimmed)}` : searchTargetPath);
  };

  const handleLogout = async () => {
    await logout();
    notify({
      title: 'Signed out',
      description: 'Your READORA session has been closed.',
      variant: 'info',
    });
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E5E3DC] bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-md p-2 text-[#262B2D] hover:bg-[#F5F4EF] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="truncate text-lg font-semibold text-[#172B3A]">{title}</h1>
      </div>

      <div className="flex items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="relative hidden md:block w-64 lg:w-80">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#828782]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/60 py-1.5 pl-9 pr-3 text-sm text-[#262B2D] placeholder:text-[#828782] focus:border-[#172B3A] focus:bg-white focus:outline-none"
          />
        </form>

        <div className="relative">
          <button
            type="button"
            onClick={() => setAlertsOpen((prev) => !prev)}
            aria-label="Open library notifications"
            aria-expanded={alertsOpen}
            className="relative flex h-9 w-9 items-center justify-center rounded-md border border-[#E5E3DC] bg-white text-[#262B2D] hover:bg-[#F5F4EF]"
          >
            <Bell className="h-4 w-4" />
            {alerts.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded bg-[#B6534C] px-1 text-[10px] font-semibold text-white tabular-nums">
                {alerts.length}
              </span>
            )}
          </button>

          {alertsOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-md border border-[#E5E3DC] bg-white shadow-lg">
              <div className="border-b border-[#E5E3DC] px-4 py-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#172B3A]">Library Notices</span>
                <button
                  type="button"
                  onClick={() => setAlertsOpen(false)}
                  className="text-xs text-[#828782] hover:text-[#262B2D]"
                >
                  Close
                </button>
              </div>
              <div className="divide-y divide-[#E5E3DC] max-h-72 overflow-y-auto">
                {alerts.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-[#828782]">
                    No active library notices at this time.
                  </p>
                ) : (
                  alerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        navigate(alert.to);
                      }}
                      className="block w-full px-4 py-3 text-left hover:bg-[#F5F4EF]"
                    >
                      <p className="text-xs font-medium text-[#262B2D]">{alert.title}</p>
                      <p className="mt-0.5 text-xs text-[#828782]">{alert.detail}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-2.5 border-l border-[#E5E3DC] pl-3">
          <div className="text-right leading-tight">
            <p className="text-sm font-medium text-[#262B2D] whitespace-nowrap">
              {user?.fullName}
            </p>
            <p className="text-xs text-[#828782] whitespace-nowrap">
              {user?.role === 'ADMIN'
                ? user.staffTitle || 'Administrator'
                : user?.role === 'FACULTY'
                  ? `${user.facultyId || 'FAC'} · ${user.designation || 'Faculty'}`
                  : user?.studentId}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Log out of READORA"
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#262B2D] hover:bg-[#F5F4EF] whitespace-nowrap shrink-0"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
