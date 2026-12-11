import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Unable to load library data',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-md border border-[#B6534C]/30 bg-white px-6 py-10 text-center"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-md bg-[#FBECEB] text-[#B6534C]">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#262B2D]">{title}</h3>
      <p className="mt-1.5 max-w-lg text-sm text-[#828782] leading-relaxed">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] transition-colors whitespace-nowrap"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry Request
        </button>
      )}
    </div>
  );
}
