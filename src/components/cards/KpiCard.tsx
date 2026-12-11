import React from 'react';

interface KpiCardProps {
  label: string;
  value: string | number;
  helper?: string;
  accent?: 'navy' | 'sage' | 'amber' | 'red';
  icon?: React.ReactNode;
}

const ACCENT_TEXT: Record<NonNullable<KpiCardProps['accent']>, string> = {
  navy: 'text-[#172B3A]',
  sage: 'text-[#55796F]',
  amber: 'text-[#C18A53]',
  red: 'text-[#B6534C]',
};

export function KpiCard({ label, value, helper, accent = 'navy', icon }: KpiCardProps) {
  return (
    <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#828782]">{label}</p>
        {icon && <span className="text-[#828782]">{icon}</span>}
      </div>
      <p className={`mt-2 text-2xl font-bold font-mono tabular-nums ${ACCENT_TEXT[accent]}`}>
        {value}
      </p>
      {helper && <p className="mt-1 text-[11px] text-[#828782] leading-snug">{helper}</p>}
    </div>
  );
}
