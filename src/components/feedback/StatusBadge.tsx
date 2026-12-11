import React from 'react';

type StatusTone = 'success' | 'warning' | 'danger' | 'neutral' | 'navy';

const STATUS_MAP: Record<string, { label: string; tone: StatusTone }> = {
  AVAILABLE: { label: 'Available', tone: 'success' },
  ACTIVE: { label: 'Active', tone: 'success' },
  EXCELLENT: { label: 'Excellent', tone: 'success' },
  GOOD: { label: 'Good', tone: 'success' },
  PAID: { label: 'Paid', tone: 'success' },
  REPAIRED: { label: 'Repaired', tone: 'success' },
  FULFILLED: { label: 'Fulfilled', tone: 'success' },
  RETURNED: { label: 'Returned', tone: 'neutral' },
  COMPLETED: { label: 'Completed', tone: 'neutral' },
  CONFIRMED: { label: 'Confirmed', tone: 'navy' },
  CHECKED_IN: { label: 'Checked In', tone: 'success' },
  READY_FOR_PICKUP: { label: 'Ready for Pickup', tone: 'success' },
  LOW: { label: 'Low Risk', tone: 'success' },

  ISSUED: { label: 'Issued', tone: 'navy' },
  BOOKED: { label: 'Reserved', tone: 'navy' },
  RESERVED: { label: 'Reserved', tone: 'navy' },
  OCCUPIED: { label: 'Occupied', tone: 'warning' },
  WAITING: { label: 'Waiting in Queue', tone: 'warning' },
  PENDING: { label: 'Pending', tone: 'warning' },
  PARTIALLY_PAID: { label: 'Partially Paid', tone: 'warning' },
  FAIR: { label: 'Fair', tone: 'warning' },
  UNDER_REPAIR: { label: 'Under Repair', tone: 'warning' },
  AWAITING_INSPECTION: { label: 'Awaiting Inspection', tone: 'warning' },
  REPORTED: { label: 'Reported', tone: 'warning' },
  MEDIUM: { label: 'Medium Risk', tone: 'warning' },

  PUBLISHED: { label: 'Published', tone: 'success' },
  DRAFT: { label: 'Draft', tone: 'warning' },
  ARCHIVED: { label: 'Archived', tone: 'neutral' },
  REQUIRED_READING: { label: 'Required Reading', tone: 'navy' },
  RECOMMENDED_READING: { label: 'Recommended Reading', tone: 'success' },
  REFERENCE_MATERIAL: { label: 'Reference Material', tone: 'warning' },
  ADDITIONAL_READING: { label: 'Additional Reading', tone: 'neutral' },

  OVERDUE: { label: 'Overdue', tone: 'danger' },
  DAMAGED: { label: 'Damaged', tone: 'danger' },
  LOST: { label: 'Lost', tone: 'danger' },
  POOR: { label: 'Poor', tone: 'danger' },
  SUSPENDED: { label: 'Suspended', tone: 'danger' },
  HIGH: { label: 'High Risk', tone: 'danger' },
  WRITTEN_OFF: { label: 'Written Off', tone: 'danger' },

  INACTIVE: { label: 'Inactive', tone: 'neutral' },
  UNAVAILABLE: { label: 'Unavailable', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  EXPIRED: { label: 'Expired', tone: 'neutral' },
  WAIVED: { label: 'Waived', tone: 'neutral' },
};

const TONE_CLASSES: Record<StatusTone, string> = {
  success: 'bg-[#E8EFEA] text-[#2F5248] border-[#55796F]/30',
  warning: 'bg-[#FBF3E8] text-[#8E5D28] border-[#C18A53]/35',
  danger: 'bg-[#FBECEB] text-[#8F352F] border-[#B6534C]/35',
  navy: 'bg-[#EBF0F4] text-[#172B3A] border-[#172B3A]/20',
  neutral: 'bg-[#F5F4EF] text-[#5C615D] border-[#E5E3DC]',
};

interface StatusBadgeProps {
  status: string;
  label?: string;
  className?: string;
}

export function StatusBadge({ status, label, className = '' }: StatusBadgeProps) {
  const key = status.toUpperCase();
  const mapped = STATUS_MAP[key] ?? { label: status.replace(/_/g, ' '), tone: 'neutral' as StatusTone };
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded border px-2 py-0.5 text-xs font-medium tracking-tight ${TONE_CLASSES[mapped.tone]} ${className}`}
    >
      {label ?? mapped.label}
    </span>
  );
}
