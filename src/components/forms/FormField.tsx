import React from 'react';

interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}

export function FormField({ id, label, error, hint, required, children }: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-[#262B2D]">
        {label}
        {required && (
          <span className="ml-0.5 text-[#B6534C]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-[#B6534C]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[#828782]">{hint}</p>
      ) : null}
    </div>
  );
}

export const INPUT_CLASS =
  'w-full rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D] placeholder:text-[#828782]/80 transition-colors focus:border-[#172B3A] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F5F4EF] disabled:text-[#828782]';
