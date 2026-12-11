import React from 'react';
import { BookMarked, ExternalLink, MapPin } from 'lucide-react';
import type { UserRole } from '../../types/domain';
import type { OraBookCard } from '../../types/ora';
import { BookCover } from '../books/BookCover';

interface OraBookResultCardProps {
  book: OraBookCard;
  userRole: UserRole;
  onViewDetails: (bookId: string) => void;
  onRequestReserve?: (book: OraBookCard) => void;
  disabled?: boolean;
}

export function OraBookResultCard({
  book,
  userRole,
  onViewDetails,
  onRequestReserve,
  disabled = false,
}: OraBookResultCardProps) {
  const isAvailable = book.availableCopies > 0;

  return (
    <div className="rounded-lg border border-[#E4E1D8] bg-[#FAF9F5] p-3 transition-colors hover:border-[#C8C3B6]">
      <div className="flex items-start gap-3">
        <BookCover
          title={book.title}
          author={book.author}
          category={book.category}
          coverImageUrl={book.coverImageUrl}
          size="sm"
        />

        <div className="min-w-0 flex-1">
          {book.recommendationCategory && (
            <span className="mb-1 inline-block rounded bg-[#E7EFEA] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#3D5F56] uppercase">
              {book.recommendationCategory}
            </span>
          )}

          <h4 className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#172B3A]">
            {book.title}
          </h4>
          <p className="mt-0.5 truncate text-[11px] text-[#5B6366]">
            {book.author} · {book.publicationYear}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
            <span
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium ${
                isAvailable
                  ? 'bg-[#E5F1EB] text-[#285947]'
                  : 'bg-[#F5E9E4] text-[#8E3B2E]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isAvailable ? 'bg-[#3C7B63]' : 'bg-[#B24D3C]'
                }`}
              />
              {isAvailable
                ? `${book.availableCopies} of ${book.totalCopies} available`
                : `All ${book.totalCopies} issued${book.waitingQueueCount > 0 ? ` · Queue: ${book.waitingQueueCount}` : ''}`}
            </span>

            <span className="inline-flex items-center gap-1 text-[#5B6366]">
              <MapPin className="h-3 w-3 shrink-0 text-[#55796F]" />
              <span className="truncate">{book.shelfLocation}</span>
            </span>
          </div>

          {book.reason && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#4E5659]">
              {book.reason}
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onViewDetails(book.bookId)}
              className="inline-flex items-center gap-1 rounded border border-[#D4CFC3] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172B3A] transition-colors hover:border-[#172B3A] hover:bg-[#F5F4EF]"
            >
              <span>{userRole === 'FACULTY' ? 'View in Catalog' : 'View Details'}</span>
              <ExternalLink className="h-3 w-3" />
            </button>

            {userRole === 'STUDENT' && book.canReserve && onRequestReserve && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onRequestReserve(book)}
                className="inline-flex items-center gap-1 rounded bg-[#172B3A] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#223C50] disabled:opacity-50"
              >
                <BookMarked className="h-3 w-3" />
                <span>Reserve</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
