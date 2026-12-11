import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, BookOpen, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { DemoBanner } from '../../components/layout/DemoBanner';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import { IS_DEMO_MODE } from '../../services/config';

const studentLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Enter your Student ID or institutional email address.'),
  password: z.string().min(4, 'Password is required.'),
  rememberMe: z.boolean().optional(),
});

type StudentLoginForm = z.infer<typeof studentLoginSchema>;

export function StudentLoginPage() {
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
  } = useForm<StudentLoginForm>({
    resolver: zodResolver(studentLoginSchema),
    defaultValues: { identifier: '', password: '', rememberMe: true },
  });

  const completeStudentRedirect = (fullName: string) => {
    notify({
      title: `Welcome back, ${fullName}`,
      description: 'Signed in to the READORA Student Portal.',
      variant: 'success',
    });
    const redirectTo = (location.state as { from?: string } | null)?.from;
    navigate(
      redirectTo && redirectTo.startsWith('/student') ? redirectTo : '/student/dashboard',
      { replace: true }
    );
  };


  const onSubmit = async (values: StudentLoginForm) => {
    setServerError(null);
    try {
      const user = await login({
        identifier: values.identifier,
        password: values.password,
        rememberMe: values.rememberMe,
        portal: 'STUDENT',
      });
      if (user.role !== 'STUDENT') {
        setServerError('Please use the Administrator Login portal for staff accounts.');
        return;
      }
      completeStudentRedirect(user.fullName);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : 'Unable to sign in to student account.'
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4EF]">
      <DemoBanner />
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-[#E5E3DC] bg-white p-12">
          <Link to="/">
            <BrandLogo />
          </Link>
          <div>
            <p className="text-xs font-medium tracking-wider text-[#55796F] uppercase">
              Student Library Portal
            </p>
            <h1 className="mt-3 text-3xl font-bold leading-snug text-[#172B3A]">
              Discover Books, Join Waitlists &amp; Book Study Spaces
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#5C615D]">
              Access your university catalog, monitor loan due dates, track your reservation queue
              position, and reserve reading hall seating across campus floors.
            </p>
            <div className="mt-8 flex items-center gap-3 rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/70 p-4 text-xs text-[#262B2D]">
              <BookOpen className="h-5 w-5 shrink-0 text-[#55796F]" aria-hidden="true" />
              <span>
                Need an account? Enrolled students can self-register with their Student ID and
                institutional email and password.
              </span>
            </div>
          </div>
          <p className="text-xs text-[#828782]">READORA – Smart University Library System</p>
        </div>

        <div className="flex flex-col justify-center px-4 py-12 sm:px-8 lg:col-span-7">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <Link to="/">
                <BrandLogo />
              </Link>
              <Link to="/admin/login" className="text-xs font-medium text-[#172B3A] hover:underline">
                Admin Login
              </Link>
            </div>

            <div className="rounded-md border border-[#E5E3DC] bg-white p-7 sm:p-8">
              <div>
                <h2 className="text-2xl font-bold text-[#172B3A]">Student Login</h2>
                <p className="mt-1.5 text-sm text-[#828782]">
                  Enter your Student ID or institutional email address.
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
                    id="student-identifier"
                    label="Student ID or Institutional Email"
                    error={errors.identifier?.message}
                    required
                  >
                    <input
                      id="student-identifier"
                      type="text"
                      autoComplete="username"
                      placeholder="STU-2026-0104 or name@university.edu"
                      className={INPUT_CLASS}
                      {...register('identifier')}
                    />
                  </FormField>

                  <FormField
                    id="student-password"
                    label="Password"
                    error={errors.password?.message}
                    required
                  >
                    <div className="relative">
                      <input
                        id="student-password"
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
                        className="h-4 w-4 rounded border-[#E5E3DC] accent-[#55796F]"
                        {...register('rememberMe')}
                      />
                      <span>Remember session</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-2 w-full rounded-md bg-[#55796F] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#46665D] disabled:opacity-60 transition-colors"
                  >
                    {isSubmitting ? 'Signing In...' : 'Sign In as Student'}
                  </button>
                </form>

              {IS_DEMO_MODE && (
                <div className="mt-6 rounded-md border border-[#C18A53]/35 bg-[#FBF6EE] p-3.5 text-xs text-[#6B471F]">
                  <p className="font-semibold">Demo Mode Preview Account</p>
                  <p className="mt-1 leading-relaxed">
                    Use <span className="font-mono">STU-2026-0104</span> (Aarav Sharma) with any 4+
                    character preview passphrase to explore the Student Portal.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setValue('identifier', 'STU-2026-0104');
                      setValue('password', 'demo-preview');
                    }}
                    className="mt-2 text-xs font-semibold text-[#172B3A] underline underline-offset-2 hover:text-[#55796F]"
                  >
                    Fill Demo Student ID
                  </button>
                </div>
              )}

              <div className="mt-6 border-t border-[#E5E3DC] pt-4 text-center text-xs text-[#828782] space-y-2">
                <p>
                  New to the university library?{' '}
                  <Link
                    to="/student/register"
                    className="font-semibold text-[#172B3A] hover:underline"
                  >
                    Create Student Account
                  </Link>
                </p>
                <p>
                  Faculty or library staff?{' '}
                  <Link to="/faculty/login" className="font-medium text-[#172B3A] hover:underline">
                    Faculty Login
                  </Link>
                  {' · '}
                  <Link to="/admin/login" className="font-medium text-[#55796F] hover:underline">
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
