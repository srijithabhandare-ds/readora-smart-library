import React from 'react';

export function LoadingSkeleton({ rows = 5, variant = 'table' }: { rows?: number; variant?: 'table' | 'cards' | 'dashboard' }) {
  if (variant === 'dashboard') {
    return (
      <div className="space-y-6 animate-pulse" aria-label="Loading dashboard data">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-md border border-[#E5E3DC] bg-white p-5">
              <div className="h-3 w-24 rounded bg-[#E5E3DC]" />
              <div className="mt-4 h-7 w-16 rounded bg-[#E5E3DC]" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-72 rounded-md border border-[#E5E3DC] bg-white p-5" />
          <div className="h-72 rounded-md border border-[#E5E3DC] bg-white p-5" />
        </div>
      </div>
    );
  }

  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 animate-pulse" aria-label="Loading records">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-48 rounded-md border border-[#E5E3DC] bg-white p-5">
            <div className="h-4 w-3/4 rounded bg-[#E5E3DC]" />
            <div className="mt-2 h-3 w-1/2 rounded bg-[#F5F4EF]" />
            <div className="mt-6 h-3 w-full rounded bg-[#F5F4EF]" />
            <div className="mt-2 h-3 w-5/6 rounded bg-[#F5F4EF]" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white animate-pulse" aria-label="Loading table">
      <div className="h-11 border-b border-[#E5E3DC] bg-[#F5F4EF]/70 px-4" />
      <div className="divide-y divide-[#E5E3DC]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <div className="h-3.5 w-1/4 rounded bg-[#E5E3DC]" />
            <div className="h-3.5 w-1/3 rounded bg-[#F5F4EF]" />
            <div className="h-3.5 w-1/6 rounded bg-[#F5F4EF]" />
            <div className="ml-auto h-3.5 w-16 rounded bg-[#E5E3DC]" />
          </div>
        ))}
      </div>
    </div>
  );
}
