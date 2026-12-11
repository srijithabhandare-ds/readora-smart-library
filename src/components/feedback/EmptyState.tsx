import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-[#E5E3DC] bg-white px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-md border border-[#E5E3DC] bg-[#F5F4EF] text-[#55796F]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#262B2D]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#828782] leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
