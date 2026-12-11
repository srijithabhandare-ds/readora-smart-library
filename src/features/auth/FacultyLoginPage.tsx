import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, BookCopy, Eye, EyeOff, GraduationCap } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { DemoBanner } from '../../components/layout/DemoBanner';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import { IS_DEMO_MODE } from '../../services/config';

const facultyLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Enter your Faculty ID or institutional email address.'),
  password: z.string().min(4, 'Password is required.'),
  rememberMe: z.boolean().optional(),
});

type FacultyLoginForm = z.infer<typeof facultyLoginSchema>;

export function FacultyLoginPage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FacultyLoginForm>({
    resolver: zodResolver(facultyLoginSchema),
    defaultValues: { identifier: '', password: '', rememberMe: true },
  });

  const completeFacultyRedirect = (fullName: string) => {
    notify({
      title: `Welcome, ${fullName}`,
      description: 'Signed in to the READORA Faculty Portal.',
      variant: 'success',
    });
    const redirectTo = (location.state as { from?: string } | null)?.from;
    navigate(
      redirectTo && redirectTo.startsWith('/faculty') ? redirectTo : '/faculty/dashboard',
      { replace: true }
    );
  };


  const onSubmit = async (values: FacultyLoginForm) => {
    setServerError(null);
    try {
      const user = await login({
        identifier: values.identifier,
        password: values.password,
        rememberMe: values.rememberMe,
        portal: 'FACULTY',
      });
      if (user.role !== 'FACULTY') {
        setServerError('This account does not hold Faculty Portal privileges.');
        return;
      }
      completeFacultyRedirect(user.fullName);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : 'Unable to sign in to faculty account.'
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4EF]">
      <DemoBanner />
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#213A44] p-12 text-[#F5F4EF]">
          <Link to="/">
            <BrandLogo inverted />
          </Link>
          <div>
            <p className="text-xs font-medium tracking-wider text-[#A3C1B7] uppercase">
              Faculty Academic Workspace
            </p>
            <h1 className="mt-3 text-3xl font-bold leading-snug">
              Curate Course Reading Lists for Your Students
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#F5F4EF]/80">
              Organize semester textbooks, recommended monographs, and reference materials for your
              assigned university courses with live library copy availability.
            </p>
            <div className="mt-8 border-t border-white/10 pt-6 space-y-2.5 text-xs text-[#F5F4EF]/75">
              <div className="flex items-center gap-2">
                <BookCopy className="h-4 w-4 text-[#A3C1B7]" aria-hidden="true" />
                <span>Categorize Required, Recommended, Reference &amp; Additional readings</span>
              </div>
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#A3C1B7]" aria-hidden="true" />
                <span>Aligned with Indian university departments, semesters &amp; academic years</span>
              </div>
            </div>
          </div>
          <p className="text-xs text-[#F5F4EF]/55">READORA – Smart University Library System</p>
        </div>

        <div className="flex flex-col justify-center px-4 py-12 sm:px-8 lg:col-span-7">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <Link to="/">
                <BrandLogo />
              </Link>
              <Link to="/login" className="text-xs font-medium text-[#172B3A] hover:underline">
                All Portals
              </Link>
            </div>

            <div className="rounded-md border border-[#E5E3DC] bg-white p-7 sm:p-8">
              <div>
                <h2 className="text-2xl font-bold text-[#172B3A]">Faculty Login</h2>
                <p className="mt-1.5 text-sm text-[#828782]">
                  Sign in with your Faculty ID or institutional email address.
                </p>
              </div>

              {serverError && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-md border border-[#B6534C]/35 bg-[#FBECEB] px-3.5 py-3 text-xs text-[#8F352F]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              )}

                <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
                  <FormField
                    id="faculty-identifier"
                    label="Faculty ID or Institutional Email"
                    error={errors.identifier?.message}
                    required
                  >
                    <input
                      id="faculty-identifier"
                      type="text"
                      autoComplete="username"
                      placeholder="FAC-2026-001 or ananya.rao@readora.edu"
                      className={INPUT_CLASS}
                      {...register('identifier')}
                    />
                  </FormField>

                  <FormField
                    id="faculty-password"
                    label="Password"
                    error={errors.password?.message}
                    required
                  >
                    <div className="relative">
                      <input
                        id="faculty-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        className={`${INPUT_CLASS} pr-10`}
                        {...register('password')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#828782] hover:text-[#172B3A]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </FormField>

                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-[#5C615D]">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-[#E5E3DC] accent-[#172B3A]"
                        {...register('rememberMe')}
                      />
                      <span>Remember session</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-2 w-full rounded-md bg-[#172B3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60 transition-colors"
                  >
                    {isSubmitting ? 'Verifying Credentials...' : 'Sign In as Faculty'}
                  </button>
                </form>

              {IS_DEMO_MODE && (
                <div className="mt-6 rounded-md border border-[#C18A53]/35 bg-[#FBF6EE] p-3.5 text-xs text-[#6B471F]">
                  <p className="font-semibold">Demo Mode Preview Account</p>
                  <p className="mt-1 leading-relaxed">
                    Use <span className="font-mono">FAC-2026-001</span> (Dr. Ananya Rao, Computer
                    Science) with any 4+ character passphrase to manage course reading lists.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setValue('identifier', 'FAC-2026-001');
                      setValue('password', 'demo-preview');
                    }}
                    className="mt-2 text-xs font-semibold text-[#172B3A] underline underline-offset-2 hover:text-[#55796F]"
                  >
                    Fill Demo Faculty ID
                  </button>
                </div>
              )}

              <div className="mt-6 border-t border-[#E5E3DC] pt-4 text-center text-xs text-[#828782] space-y-2">
                <p>Faculty accounts are provisioned by the University Library Administrator.</p>
                <p>
                  Other portals:{' '}
                  <Link to="/student/login" className="font-medium text-[#55796F] hover:underline">
                    Student Login
                  </Link>
                  {' · '}
                  <Link to="/admin/login" className="font-medium text-[#172B3A] hover:underline">
                    Administrator Login
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
