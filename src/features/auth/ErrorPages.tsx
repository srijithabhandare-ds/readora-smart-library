import React from 'react';
import { Link } from 'react-router-dom';
import { FileQuestion, ShieldAlert } from 'lucide-react';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { useAuth } from '../../app/providers/AuthProvider';

export function ForbiddenPage() {
  const { user } = useAuth();
  const homePath = user
    ? user.role === 'ADMIN'
      ? '/admin/dashboard'
      : user.role === 'FACULTY'
        ? '/faculty/dashboard'
        : '/student/dashboard'
    : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4EF]">
      <header className="border-b border-[#E5E3DC] bg-white px-6 py-4">
        <Link to="/">
          <BrandLogo />
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="max-w-md rounded-md border border-[#E5E3DC] bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#FBECEB] text-[#B6534C]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-4 font-mono text-xs font-medium text-[#828782]">HTTP 403</p>
          <h1 className="mt-1 text-2xl font-bold text-[#172B3A]">Access Denied</h1>
          <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
            Your institutional account role does not permit access to this portal section.
            Administrator, Faculty, and Student workspaces are strictly separated.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to={homePath}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
            >
              Return to My Portal
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4EF]">
      <header className="border-b border-[#E5E3DC] bg-white px-6 py-4">
        <Link to="/">
          <BrandLogo />
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="max-w-md rounded-md border border-[#E5E3DC] bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#F5F4EF] text-[#172B3A]">
            <FileQuestion className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-4 font-mono text-xs font-medium text-[#828782]">HTTP 404</p>
          <h1 className="mt-1 text-2xl font-bold text-[#172B3A]">Page Not Found</h1>
          <p className="mt-2 text-sm text-[#5C615D] leading-relaxed">
            The READORA library route you requested does not exist or has been moved.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to="/"
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
            >
              Return to Home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
