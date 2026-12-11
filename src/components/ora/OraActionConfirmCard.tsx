import React from 'react';
import {
  AlertTriangle,
  Armchair,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Loader2,
  XCircle,
} from 'lucide-react';
import type { OraPendingAction } from '../../types/ora';
import { formatDate } from '../../utils/libraryRules';

interface OraActionConfirmCardProps {
  action: OraPendingAction;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'FAILED';
  resultMessage?: string;
  isSubmitting: boolean;
  onConfirm: (publishImmediately?: boolean) => void;
  onCancel: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  REQUIRED_READING: 'Required',
  RECOMMENDED_READING: 'Recommended',
  REFERENCE_MATERIAL: 'Reference',
  ADDITIONAL_READING: 'Additional',
};

export function OraActionConfirmCard({
  action,
  status,
  resultMessage,
  isSubmitting,
  onConfirm,
  onCancel,
}: OraActionConfirmCardProps) {
  const icon =
    action.type === 'CREATE_RESERVATION' ? (
      <BookMarked className="h-4 w-4 text-[#172B3A]" />
    ) : action.type === 'BOOK_STUDY_SEAT' ? (
      <Armchair className="h-4 w-4 text-[#172B3A]" />
    ) : (
      <BookOpen className="h-4 w-4 text-[#172B3A]" />
    );

  const heading =
    action.type === 'CREATE_RESERVATION'
      ? 'Confirm Book Reservation'
      : action.type === 'BOOK_STUDY_SEAT'
        ? 'Confirm Study Seat Booking'
        : 'Confirm Course Reading Collection';

  return (
    <div className="mt-2.5 rounded-lg border border-[#C9D5D0] bg-[#F5F8F6] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white border border-[#DCE5E1]">
            {icon}
          </div>
          <div>
            <p className="text-[12px] font-semibold text-[#172B3A]">{heading}</p>
            <p className="text-[11px] text-[#556165]">
              {status === 'PENDING'
                ? 'Explicit confirmation required before saving to READORA'
                : status === 'CONFIRMED'
                  ? 'Executed via READORA library service'
                  : status === 'CANCELLED'
                    ? 'Cancelled by user'
                    : 'Action could not be completed'}
            </p>
          </div>
        </div>
      </div>

      {/* Action Details */}
      <div className="mt-2.5 rounded-md border border-[#E4E1D8] bg-white p-2.5 text-[12px] text-[#262B2D]">
        {action.type === 'CREATE_RESERVATION' && (
          <div className="space-y-1">
            <p className="font-semibold text-[#172B3A]">{action.bookTitle}</p>
            <p className="text-[11px] text-[#5B6366]">
              Queue order: Strict FIFO · Current waiting queue: {action.waitingQueueCount}
            </p>
          </div>
        )}

        {action.type === 'BOOK_STUDY_SEAT' && (
          <div className="space-y-1">
            <p className="font-semibold text-[#172B3A]">
              Seat {action.seatCode} · {action.floor}
            </p>
            <p className="text-[11px] text-[#5B6366]">
              {action.zone} · {formatDate(action.bookingDate)} · {action.slotLabel} IST
            </p>
          </div>
        )}

        {action.type === 'CREATE_READING_COLLECTION' && (
          <div className="space-y-2">
            <div>
              <p className="font-semibold text-[#172B3A]">{action.title}</p>
              <p className="text-[11px] text-[#5B6366]">
                {action.courseCode} · {action.courseTitle} · Semester {action.semester} ({action.academicYear})
              </p>
            </div>
            <ul className="space-y-1 border-t border-[#EEECE6] pt-2">
              {action.books.map((b) => (
                <li
                  key={b.bookId}
                  className="flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="truncate font-medium text-[#262B2D]">{b.bookTitle}</span>
                  <span className="shrink-0 rounded bg-[#F5F4EF] px-1.5 py-0.5 text-[10px] font-semibold text-[#3D5F56]">
                    {CATEGORY_LABELS[b.category] || b.category}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Controls or Outcome */}
      {status === 'PENDING' ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {action.type === 'CREATE_READING_COLLECTION' ? (
            <>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onConfirm(false)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#172B3A] bg-white px-3 py-1.5 text-[12px] font-medium text-[#172B3A] transition-colors hover:bg-[#F5F4EF] disabled:opacity-50"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save as Draft</span>
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#223C50] disabled:opacity-50"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Confirm &amp; Publish</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onConfirm()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#223C50] disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {action.type === 'CREATE_RESERVATION'
                  ? 'Confirm Reservation'
                  : 'Confirm Seat Booking'}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="rounded-md px-2.5 py-1.5 text-[12px] font-medium text-[#5B6366] transition-colors hover:bg-[#E9E6DD] hover:text-[#172B3A] disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div
          className={`mt-2.5 flex items-start gap-2 rounded-md px-2.5 py-2 text-[12px] ${
            status === 'CONFIRMED'
              ? 'bg-[#E5F1EB] text-[#1F4B3B]'
              : status === 'CANCELLED'
                ? 'bg-[#EFECE4] text-[#4E5659]'
                : 'bg-[#F8EAE6] text-[#8E3B2E]'
          }`}
        >
          {status === 'CONFIRMED' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
          {status === 'CANCELLED' && <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
          {status === 'FAILED' && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
          <span className="leading-snug">{resultMessage}</span>
        </div>
      )}
    </div>
  );
}
