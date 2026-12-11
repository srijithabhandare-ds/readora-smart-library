import React from 'react';
import { Info } from 'lucide-react';
import { API_BASE_URL, IS_DEMO_MODE } from '../../services/config';

/**
 * Visible DEMO MODE banner rendered strictly when VITE_DEMO_MODE=true.
 */
export function DemoBanner() {
  if (!IS_DEMO_MODE) return null;

  return (
    <div
      role="region"
      aria-label="Demo mode notice"
      className="border-b border-[#C18A53]/35 bg-[#FBF6EE] px-4 py-1.5 text-xs text-[#6B471F]"
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Info className="h-3.5 w-3.5 shrink-0 text-[#C18A53]" aria-hidden="true" />
          <span>
            <strong className="font-semibold">DEMO MODE</strong> — Previewing READORA with
            isolated sample library data. Demo authentication is for preview only.
          </span>
        </div>
        <span className="font-mono text-[11px] text-[#828782] hidden md:inline">
          API Target: {API_BASE_URL}
        </span>
      </div>
    </div>
  );
}
