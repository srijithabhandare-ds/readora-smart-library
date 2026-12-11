import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  totalPages: number;
  totalElements: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  page,
  totalPages,
  totalElements,
  pageSize,
  onPageChange,
}: PaginationProps) {
  if (totalElements === 0) return null;

  const start = page * pageSize + 1;
  const end = Math.min((page + 1) * pageSize, totalElements);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E3DC] bg-white px-4 py-3 text-xs text-[#828782]">
      <p className="tabular-nums">
        Showing <span className="font-medium text-[#262B2D]">{start}</span>–
        <span className="font-medium text-[#262B2D]">{end}</span> of{' '}
        <span className="font-medium text-[#262B2D]">{totalElements}</span> records
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(0, page - 1))}
          disabled={page === 0}
          aria-label="Previous page"
          className="inline-flex items-center gap-1 rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 font-medium text-[#262B2D] hover:bg-[#F5F4EF] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </button>
        <span className="px-2 tabular-nums text-[#262B2D]">
          Page {page + 1} of {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
          disabled={page + 1 >= totalPages}
          aria-label="Next page"
          className="inline-flex items-center gap-1 rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 font-medium text-[#262B2D] hover:bg-[#F5F4EF] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
