import React, { useState } from 'react';

interface BookCoverProps {
  title: string;
  author: string;
  category: string;
  coverImageUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

const CATEGORY_THEMES: Record<string, { bg: string; border: string; text: string; accent: string }> = {
  'Computer Science': { bg: '#172B3A', border: '#2A4356', text: '#F5F4EF', accent: '#A3C1B7' },
  Physics: { bg: '#3B5850', border: '#55796F', text: '#F5F4EF', accent: '#E8EFEA' },
  'Law & Jurisprudence': { bg: '#EDE9DF', border: '#D4CFC3', text: '#172B3A', accent: '#8E5D28' },
  Architecture: { bg: '#262B2D', border: '#3E4548', text: '#F5F4EF', accent: '#A3C1B7' },
  Economics: { bg: '#223644', border: '#385265', text: '#F5F4EF', accent: '#D9B282' },
  Mathematics: { bg: '#48665D', border: '#618278', text: '#F5F4EF', accent: '#F5F4EF' },
  Literature: { bg: '#EFECE4', border: '#D5D0C3', text: '#262B2D', accent: '#55796F' },
  Biology: { bg: '#2C463F', border: '#46685E', text: '#F5F4EF', accent: '#D8E7E0' },
};

const SIZE_CLASSES = {
  sm: 'w-11 h-15 rounded',
  md: 'w-28 h-40 rounded-md',
  lg: 'w-44 h-60 rounded-md',
};

export function BookCover({
  title,
  author,
  category,
  coverImageUrl,
  size = 'md',
}: BookCoverProps) {
  const [imgError, setImgError] = useState(false);
  const theme = CATEGORY_THEMES[category] ?? CATEGORY_THEMES['Computer Science'];

  if (coverImageUrl && !imgError) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-[#E5E3DC] bg-[#F5F4EF] ${SIZE_CLASSES[size]}`}
      >
        <img
          src={coverImageUrl}
          alt={`Cover of ${title} by ${author}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  // Editorial university-press linen typographic cover fallback
  if (size === 'sm') {
    return (
      <div
        aria-hidden="true"
        style={{ backgroundColor: theme.bg, borderColor: theme.border, color: theme.text }}
        className={`flex shrink-0 flex-col justify-between overflow-hidden border p-1.5 ${SIZE_CLASSES.sm}`}
      >
        <div className="h-0.5 w-4" style={{ backgroundColor: theme.accent }} />
        <span className="line-clamp-2 text-[9px] font-semibold leading-tight">{title}</span>
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: theme.bg, borderColor: theme.border, color: theme.text }}
      className={`relative flex shrink-0 flex-col justify-between overflow-hidden border p-3.5 shadow-sm ${SIZE_CLASSES[size]}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="truncate text-[10px] font-medium tracking-wider uppercase opacity-80"
          style={{ color: theme.accent }}
        >
          {category}
        </span>
      </div>
      <div className="my-auto py-2">
        <div className="mb-2 h-px w-8" style={{ backgroundColor: theme.accent }} />
        <p
          className={`font-semibold leading-snug ${
            size === 'lg' ? 'text-base line-clamp-4' : 'text-xs line-clamp-3'
          }`}
        >
          {title}
        </p>
      </div>
      <p className="truncate text-[10px] opacity-75">{author}</p>
    </div>
  );
}
