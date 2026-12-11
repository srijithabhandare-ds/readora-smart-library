import React, { useCallback, useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Student } from '../../types/domain';
import { studentApi } from '../../services/studentApi';
import { DEPARTMENTS } from '../../utils/indiaConstants';
import { useAuth } from '../../app/providers/AuthProvider';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import {
  ACADEMIC_YEARS,
  INDIAN_DEGREE_PROGRAMMES,
  INDIAN_STATES_AND_UTS,
} from '../../utils/indiaConstants';
import { formatDate, isValidIndianMobile, isValidIndianPinCode } from '../../utils/libraryRules';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.'),
  department: z.string().min(1, 'Select your department.'),
  programme: z.string().min(1, 'Select your degree programme.'),
  course: z.string().trim().min(2, 'Course name is required.'),
  semester: z.coerce.number().int().min(1, 'Semester 1–10').max(10, 'Semester 1–10'),
  academicYear: z.string().min(4, 'Academic year is required.'),
  admissionYear: z.coerce.number().int().min(2015).max(2030),
  phone: z
    .string()
    .trim()
    .refine((v) => isValidIndianMobile(v), {
      message: 'Enter a valid Indian mobile number (+91 followed by 10 digits starting 6–9).',
    }),
  houseBuilding: z.string().trim().min(2, 'House or hostel block is required.'),
  street: z.string().trim().min(2, 'Street is required.'),
  area: z.string().trim().min(2, 'Area/locality is required.'),
  city: z.string().trim().min(2, 'City is required.'),
  district: z.string().trim().min(2, 'District is required.'),
  stateUt: z.string().min(2, 'Select State or UT.'),
  pinCode: z
    .string()
    .trim()
    .refine((v) => isValidIndianPinCode(v), {
      message: 'Enter a valid 6-digit Indian PIN code.',
    }),
});

type ProfileForm = z.infer<typeof profileSchema>;

export function StudentProfilePage() {
  const { refreshUser } = useAuth();
  const { notify } = useToast();
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema) as Resolver<ProfileForm>,
  });

  const mapStudentToForm = (data: Student): ProfileForm => ({
    fullName: data.fullName,
    department: data.department,
    programme: data.programme || 'B.Tech',
    course: data.course,
    semester: data.semester,
    academicYear: data.academicYear || '2026-27',
    admissionYear: data.admissionYear || 2025,
    phone: data.phone,
    houseBuilding: data.address?.houseBuilding || '',
    street: data.address?.street || '',
    area: data.address?.area || '',
    city: data.address?.city || '',
    district: data.address?.district || '',
    stateUt: data.address?.stateUt || 'Karnataka',
    pinCode: data.address?.pinCode || '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await studentApi.getMyProfile();
      setStudent(data);
      reset(mapStudentToForm(data));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your profile.');
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    load();
  }, [load]);

  const onSubmit = async (values: ProfileForm) => {
    try {
      const updated = await studentApi.updateMyProfile({
        fullName: values.fullName,
        department: values.department,
        programme: values.programme,
        course: values.course,
        semester: values.semester,
        academicYear: values.academicYear,
        admissionYear: values.admissionYear,
        phone: values.phone,
        address: {
          houseBuilding: values.houseBuilding,
          street: values.street,
          area: values.area,
          city: values.city,
          district: values.district,
          stateUt: values.stateUt,
          pinCode: values.pinCode,
          country: 'India',
        },
      });
      setStudent(updated);
      reset(mapStudentToForm(updated));
      await refreshUser();
      notify({
        title: 'Profile updated',
        description: 'Your personal academic and address information has been saved.',
        variant: 'success',
      });
    } catch (err) {
      notify({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to update profile.',
        variant: 'error',
      });
    }
  };

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !student) return <ErrorState message={error || 'Profile unavailable.'} onRetry={load} />;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">My Student Profile</h2>
        <p className="mt-0.5 text-sm text-[#828782]">
          Update your contact, Indian correspondence address, and enrollment details. Institutional
          identifiers and account role are managed by the university registrar.
        </p>
      </div>

      {/* Institutional Read-Only Summary */}
      <section className="rounded-md border border-[#E5E3DC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E3DC] pb-4">
          <h3 className="text-sm font-semibold text-[#172B3A]">Locked Institutional Credentials</h3>
          <StatusBadge status={student.accountStatus} />
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4 text-xs">
          <div>
            <dt className="text-[#828782]">Student ID</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-[#172B3A]">
              {student.studentId}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-[#828782]">Institutional Email</dt>
            <dd className="mt-1 text-sm font-medium text-[#262B2D] break-all">{student.email}</dd>
          </div>
          <div>
            <dt className="text-[#828782]">Member Since</dt>
            <dd className="mt-1 text-sm font-medium text-[#262B2D] tabular-nums">
              {formatDate(student.registrationDate)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Editable Form */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="rounded-md border border-[#E5E3DC] bg-white p-6 space-y-6"
      >
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-[#172B3A] border-b border-[#E5E3DC] pb-3">
            Academic &amp; Contact Information
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="prof-name" label="Full Name" error={errors.fullName?.message} required>
              <input id="prof-name" className={INPUT_CLASS} {...register('fullName')} />
            </FormField>

            <FormField
              id="prof-phone"
              label="Indian Mobile Number"
              hint="+91 followed by 10 digits"
              error={errors.phone?.message}
              required
            >
              <input id="prof-phone" className={INPUT_CLASS} {...register('phone')} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField
              id="prof-dept"
              label="Department"
              error={errors.department?.message}
              required
            >
              <select id="prof-dept" className={INPUT_CLASS} {...register('department')}>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="prof-prog"
              label="Degree Programme"
              error={errors.programme?.message}
              required
            >
              <select id="prof-prog" className={INPUT_CLASS} {...register('programme')}>
                {INDIAN_DEGREE_PROGRAMMES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="prof-sem" label="Semester" error={errors.semester?.message} required>
              <select id="prof-sem" className={INPUT_CLASS} {...register('semester')}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField
              id="prof-course"
              label="Course / Specialization"
              error={errors.course?.message}
              required
            >
              <input id="prof-course" className={INPUT_CLASS} {...register('course')} />
            </FormField>

            <FormField
              id="prof-ay"
              label="Academic Year"
              error={errors.academicYear?.message}
              required
            >
              <select id="prof-ay" className={INPUT_CLASS} {...register('academicYear')}>
                {ACADEMIC_YEARS.map((ay) => (
                  <option key={ay} value={ay}>
                    {ay}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="prof-adm"
              label="Admission Year"
              error={errors.admissionYear?.message}
              required
            >
              <input
                id="prof-adm"
                type="number"
                className={`${INPUT_CLASS} tabular-nums`}
                {...register('admissionYear')}
              />
            </FormField>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-[#172B3A] border-b border-[#E5E3DC] pb-3">
            Indian Address Details
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="prof-house"
              label="House / Hostel Block / Building"
              error={errors.houseBuilding?.message}
              required
            >
              <input id="prof-house" className={INPUT_CLASS} {...register('houseBuilding')} />
            </FormField>
            <FormField id="prof-street" label="Street / Road" error={errors.street?.message} required>
              <input id="prof-street" className={INPUT_CLASS} {...register('street')} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="prof-area" label="Area / Locality" error={errors.area?.message} required>
              <input id="prof-area" className={INPUT_CLASS} {...register('area')} />
            </FormField>
            <FormField id="prof-city" label="City" error={errors.city?.message} required>
              <input id="prof-city" className={INPUT_CLASS} {...register('city')} />
            </FormField>
            <FormField id="prof-district" label="District" error={errors.district?.message} required>
              <input id="prof-district" className={INPUT_CLASS} {...register('district')} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="prof-state" label="State / UT" error={errors.stateUt?.message} required>
              <select id="prof-state" className={INPUT_CLASS} {...register('stateUt')}>
                {INDIAN_STATES_AND_UTS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="prof-pin" label="PIN Code" error={errors.pinCode?.message} required>
              <input
                id="prof-pin"
                maxLength={6}
                className={`${INPUT_CLASS} font-mono`}
                {...register('pinCode')}
              />
            </FormField>
            <FormField id="prof-country" label="Country">
              <input id="prof-country" value="India" disabled className={`${INPUT_CLASS} bg-[#F5F4EF] text-[#5C615D]`} />
            </FormField>
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-[#E5E3DC] pt-4">
          <button
            type="submit"
            disabled={isSubmitting || !isDirty}
            className="rounded-md bg-[#172B3A] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
