import type { PaymentMethod, ReadingCategory, SeatTimeSlot } from '../types/domain';

export const COVER_IMAGES = {
  hero: '/src/assets/images/hero_university_library_1796820835691.jpg',
  algorithms: '/src/assets/images/cover_algorithms_textbook_1796820835688.jpg',
  quantum: '/src/assets/images/cover_quantum_mechanics_1796820837135.jpg',
  law: '/src/assets/images/cover_constitutional_law_1796820836824.jpg',
  architecture: '/src/assets/images/cover_modern_architecture_1796820836612.jpg',
} as const;

export const BOOK_CATEGORIES = [
  'Computer Science',
  'Electronics & Computing',
  'Physics',
  'Law & Jurisprudence',
  'Architecture',
  'Economics & Commerce',
  'Mathematics',
  'Literature',
  'Biology',
] as const;

export const DEPARTMENTS = [
  'Computer Science',
  'Electronics & Communication',
  'Applied Physics',
  'School of Law',
  'Architecture & Planning',
  'Commerce & Economics',
  'Mathematics & Statistics',
  'Biotechnology',
] as const;

export const SEAT_TIME_SLOTS: SeatTimeSlot[] = [
  { id: 'slot-1', label: '08:00 AM – 10:00 AM', startTime: '08:00', endTime: '10:00' },
  { id: 'slot-2', label: '10:00 AM – 12:00 PM', startTime: '10:00', endTime: '12:00' },
  { id: 'slot-3', label: '12:00 PM – 02:00 PM', startTime: '12:00', endTime: '14:00' },
  { id: 'slot-4', label: '02:00 PM – 04:00 PM', startTime: '14:00', endTime: '16:00' },
  { id: 'slot-5', label: '04:00 PM – 06:00 PM', startTime: '16:00', endTime: '18:00' },
  { id: 'slot-6', label: '06:00 PM – 08:00 PM', startTime: '18:00', endTime: '20:00' },
];

export const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi (NCT)',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const;

export const INDIAN_DEGREE_PROGRAMMES = [
  'B.Tech',
  'B.E.',
  'B.Sc.',
  'B.Com',
  'BBA',
  'BCA',
  'B.A.',
  'M.Tech',
  'M.Sc.',
  'MBA',
  'MCA',
  'Ph.D.',
] as const;

export const ACADEMIC_YEARS = ['2024-25', '2025-26', '2026-27', '2027-28'] as const;

export const WEEKDAYS_MON_FIRST = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const PAYMENT_METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'UPI', label: 'UPI (Manual Reference)' },
  { value: 'CASH', label: 'Cash at Library Counter' },
  { value: 'NEFT', label: 'NEFT Bank Transfer' },
  { value: 'IMPS', label: 'IMPS Transfer' },
  { value: 'BANK_TRANSFER', label: 'Direct Bank Transfer' },
  { value: 'OTHER', label: 'Other Manually Recorded Method' },
];

export const READING_CATEGORY_OPTIONS: { value: ReadingCategory; label: string; shortLabel: string }[] = [
  { value: 'REQUIRED_READING', label: 'Required Reading', shortLabel: 'Required' },
  { value: 'RECOMMENDED_READING', label: 'Recommended Reading', shortLabel: 'Recommended' },
  { value: 'REFERENCE_MATERIAL', label: 'Reference Material', shortLabel: 'Reference' },
  { value: 'ADDITIONAL_READING', label: 'Additional Reading', shortLabel: 'Additional' },
];
