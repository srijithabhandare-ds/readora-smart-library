import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { DemoBanner } from '../../components/layout/DemoBanner';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import {
  ACADEMIC_YEARS,
  DEPARTMENTS,
  INDIAN_DEGREE_PROGRAMMES,
  INDIAN_STATES_AND_UTS,
} from '../../utils/indiaConstants';
import { isValidIndianMobile, isValidIndianPinCode } from '../../utils/libraryRules';

const studentRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
    studentId: z
      .string()
      .trim()
      .min(4, 'Enter a valid university Student ID (e.g., STU-2026-0215).')
      .regex(/^[A-Za-z0-9-]+$/, 'Student ID may only contain letters, numbers, and hyphens.'),
    email: z.string().trim().email('Enter a valid institutional email address.'),
    phone: z
      .string()
      .trim()
      .refine((v) => isValidIndianMobile(v), {
        message: 'Enter a valid Indian mobile number (+91 followed by 10 digits starting 6–9).',
      }),
    department: z.string().min(1, 'Select your academic department.'),
    programme: z.string().min(1, 'Select your degree programme.'),
    course: z.string().trim().min(2, 'Enter your enrolled course or specialization.'),
    semester: z.coerce.number().int().min(1, 'Semester must be 1–10.').max(10, 'Semester must be 1–10.'),
    academicYear: z.string().min(4, 'Select the current academic year.'),
    admissionYear: z.coerce
      .number()
      .int()
      .min(2015, 'Enter a valid admission year.')
      .max(2030, 'Enter a valid admission year.'),
    houseBuilding: z.string().trim().min(2, 'Enter house, hostel block, or building details.'),
    street: z.string().trim().min(2, 'Enter street or road name.'),
    area: z.string().trim().min(2, 'Enter locality or area.'),
    city: z.string().trim().min(2, 'Enter city or town.'),
    district: z.string().trim().min(2, 'Enter district.'),
    stateUt: z.string().min(2, 'Select State or Union Territory.'),
    pinCode: z
      .string()
      .trim()
      .refine((v) => isValidIndianPinCode(v), {
        message: 'Enter a valid 6-digit Indian PIN code.',
      }),
    password: z.string().optional(),
    confirmPassword: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.password || data.password.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['password'],
        message: 'Password must be at least 8 characters long.',
      });
    }
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Passwords do not match.',
      });
    }
  });

type StudentRegisterForm = z.infer<typeof studentRegisterSchema>;

export function StudentRegisterPage() {
  const { registerStudent } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StudentRegisterForm>({
    resolver: zodResolver(studentRegisterSchema) as Resolver<StudentRegisterForm>,
    defaultValues: {
      fullName: '',
      studentId: '',
      email: '',
      phone: '+91 ',
      department: DEPARTMENTS[0],
      programme: INDIAN_DEGREE_PROGRAMMES[0],
      course: '',
      semester: 1,
      academicYear: ACADEMIC_YEARS[1],
      admissionYear: 2026,
      houseBuilding: '',
      street: '',
      area: '',
      city: '',
      district: '',
      stateUt: 'Karnataka',
      pinCode: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: StudentRegisterForm) => {
    setServerError(null);
    try {
      const user = await registerStudent({
        fullName: values.fullName,
        studentId: values.studentId,
        email: values.email,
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
        password: values.password || '',
      });
      notify({
        title: 'Registration complete',
        description: `Welcome to READORA, ${user.fullName}. Your student library account is active.`,
        variant: 'success',
      });
      navigate('/student/dashboard', { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to register student account.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4EF]">
      <DemoBanner />
      <header className="border-b border-[#E5E3DC] bg-white">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <Link to="/">
            <BrandLogo />
          </Link>
          <Link to="/student/login" className="text-sm font-medium text-[#172B3A] hover:underline">
            Already registered? Sign In
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-3xl rounded-md border border-[#E5E3DC] bg-white p-7 sm:p-9">
          <p className="text-xs font-medium tracking-wider text-[#55796F] uppercase">
            Student Self-Enrollment · India
          </p>
          <h1 className="mt-1.5 text-2xl font-bold text-[#172B3A]">Create Student Library Account</h1>
          <p className="mt-1.5 text-sm text-[#828782]">
            Register with your Indian institutional details to borrow books, access course reading
            lists, join waitlists, and reserve study spaces.
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-md border border-[#B6534C]/35 bg-[#FBECEB] px-3.5 py-3 text-xs text-[#8F352F]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-6">
            {/* Personal & Institutional Credentials */}
            <div className="space-y-4">
              <h2 className="border-b border-[#E5E3DC] pb-2 text-xs font-semibold uppercase tracking-wider text-[#172B3A]">
                1. Student Identity &amp; Academic Details
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="reg-fullname" label="Full Name" error={errors.fullName?.message} required>
                  <input
                    id="reg-fullname"
                    type="text"
                    placeholder="Priya Deshmukh"
                    className={INPUT_CLASS}
                    {...register('fullName')}
                  />
                </FormField>

                <FormField id="reg-studentid" label="Student ID" error={errors.studentId?.message} required>
                  <input
                    id="reg-studentid"
                    type="text"
                    placeholder="STU-2026-0215"
                    className={`${INPUT_CLASS} font-mono`}
                    {...register('studentId')}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="reg-email" label="Institutional Email" error={errors.email?.message} required>
                  <input
                    id="reg-email"
                    type="email"
                    placeholder="priya.deshmukh@readora.edu"
                    className={INPUT_CLASS}
                    {...register('email')}
                  />
                </FormField>

                <FormField
                  id="reg-phone"
                  label="Indian Mobile Number"
                  hint="Format: +91 9876543210"
                  error={errors.phone?.message}
                  required
                >
                  <input
                    id="reg-phone"
                    type="tel"
                    placeholder="+91 9876543210"
                    className={INPUT_CLASS}
                    {...register('phone')}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField id="reg-dept" label="Department" error={errors.department?.message} required>
                  <select id="reg-dept" className={INPUT_CLASS} {...register('department')}>
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField id="reg-prog" label="Degree Programme" error={errors.programme?.message} required>
                  <select id="reg-prog" className={INPUT_CLASS} {...register('programme')}>
                    {INDIAN_DEGREE_PROGRAMMES.map((prog) => (
                      <option key={prog} value={prog}>
                        {prog}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField id="reg-semester" label="Semester" error={errors.semester?.message} required>
                  <select id="reg-semester" className={INPUT_CLASS} {...register('semester')}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField id="reg-course" label="Course / Specialization" error={errors.course?.message} required>
                  <input
                    id="reg-course"
                    type="text"
                    placeholder="B.Tech Computer Science"
                    className={INPUT_CLASS}
                    {...register('course')}
                  />
                </FormField>

                <FormField id="reg-ay" label="Academic Year" error={errors.academicYear?.message} required>
                  <select id="reg-ay" className={INPUT_CLASS} {...register('academicYear')}>
                    {ACADEMIC_YEARS.map((ay) => (
                      <option key={ay} value={ay}>
                        {ay}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField id="reg-admyear" label="Admission Year" error={errors.admissionYear?.message} required>
                  <input
                    id="reg-admyear"
                    type="number"
                    min={2015}
                    max={2030}
                    className={`${INPUT_CLASS} tabular-nums`}
                    {...register('admissionYear')}
                  />
                </FormField>
              </div>
            </div>

            {/* Indian Address Fields */}
            <div className="space-y-4">
              <h2 className="border-b border-[#E5E3DC] pb-2 text-xs font-semibold uppercase tracking-wider text-[#172B3A]">
                2. Indian Correspondence / Hostel Address
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  id="reg-house"
                  label="House / Hostel Block / Building"
                  error={errors.houseBuilding?.message}
                  required
                >
                  <input
                    id="reg-house"
                    placeholder="Hostel Block B, Room 108"
                    className={INPUT_CLASS}
                    {...register('houseBuilding')}
                  />
                </FormField>
                <FormField id="reg-street" label="Street / Road" error={errors.street?.message} required>
                  <input
                    id="reg-street"
                    placeholder="University Main Road"
                    className={INPUT_CLASS}
                    {...register('street')}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField id="reg-area" label="Area / Locality" error={errors.area?.message} required>
                  <input
                    id="reg-area"
                    placeholder="Koramangala"
                    className={INPUT_CLASS}
                    {...register('area')}
                  />
                </FormField>
                <FormField id="reg-city" label="City / Town" error={errors.city?.message} required>
                  <input
                    id="reg-city"
                    placeholder="Bengaluru"
                    className={INPUT_CLASS}
                    {...register('city')}
                  />
                </FormField>
                <FormField id="reg-district" label="District" error={errors.district?.message} required>
                  <input
                    id="reg-district"
                    placeholder="Bengaluru Urban"
                    className={INPUT_CLASS}
                    {...register('district')}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField id="reg-state" label="State / Union Territory" error={errors.stateUt?.message} required>
                  <select id="reg-state" className={INPUT_CLASS} {...register('stateUt')}>
                    {INDIAN_STATES_AND_UTS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField
                  id="reg-pin"
                  label="PIN Code"
                  hint="6 digits (e.g., 560038)"
                  error={errors.pinCode?.message}
                  required
                >
                  <input
                    id="reg-pin"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="560038"
                    className={`${INPUT_CLASS} font-mono`}
                    {...register('pinCode')}
                  />
                </FormField>
                <FormField id="reg-country" label="Country">
                  <input id="reg-country" value="India" disabled className={`${INPUT_CLASS} bg-[#F5F4EF] text-[#5C615D]`} />
                </FormField>
              </div>
            </div>

            {/* Account Security */}
            <div className="space-y-4">
              <h2 className="border-b border-[#E5E3DC] pb-2 text-xs font-semibold uppercase tracking-wider text-[#172B3A]">
                3. Account Security
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  id="reg-password"
                  label="Password"
                  error={errors.password?.message}
                  hint="Minimum 8 characters"
                  required
                >
                  <input id="reg-password" type="password" autoComplete="new-password" className={INPUT_CLASS} {...register('password')} />
                </FormField>
                <FormField
                  id="reg-confirm"
                  label="Confirm Password"
                  error={errors.confirmPassword?.message}
                  required
                >
                  <input id="reg-confirm" type="password" autoComplete="new-password" className={INPUT_CLASS} {...register('confirmPassword')} />
                </FormField>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E3DC]">
              <p className="text-xs text-[#828782]">
                Duplicate Student IDs and emails are rejected automatically.
              </p>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-md bg-[#172B3A] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {isSubmitting ? 'Creating Account...' : 'Register Student Account'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
