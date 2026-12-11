import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { DemoBanner } from '../../components/layout/DemoBanner';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import { IS_DEMO_MODE } from '../../services/config';

const adminLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid institutional email address.'),
  password: z.string().min(4, 'Password is required.'),
  rememberMe: z.boolean().optional(),
});

type AdminLoginForm = z.infer<typeof adminLoginSchema>;

export function AdminLoginPage() {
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
  } = useForm<AdminLoginForm>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const completeAdminRedirect = (fullName: string) => {
    notify({
      title: `Welcome, ${fullName}`,
      description: 'Signed in to the READORA Administrator Portal.',
      variant: 'success',
    });
    const redirectTo = (location.state as { from?: string } | null)?.from;
    navigate(redirectTo && redirectTo.startsWith('/admin') ? redirectTo : '/admin/dashboard', {
      replace: true,
    });
  };


  const onSubmit = async (values: AdminLoginForm) => {
    setServerError(null);
    try {
      const user = await login({
        identifier: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
        portal: 'ADMIN',
      });
      if (user.role !== 'ADMIN') {
        setServerError('This account does not hold administrator privileges.');
        return;
      }
      completeAdminRedirect(user.fullName);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : 'Unable to authenticate administrator account.'
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4EF]">
      <DemoBanner />
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Left Institutional Column */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#172B3A] p-12 text-[#F5F4EF]">
          <Link to="/">
            <BrandLogo inverted />
          </Link>
          <div>
            <p className="text-xs font-medium tracking-wider text-[#A3C1B7] uppercase">
              Administrator Access
            </p>
            <h1 className="mt-3 text-3xl font-bold leading-snug">
              University Library Operations Console
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#F5F4EF]/75">
              Restricted to authorized university librarians, circulation staff, and catalog
              administrators. Public administrator registration is disabled by institutional
              security policy.
            </p>
            <div className="mt-8 border-t border-white/10 pt-6 space-y-2 text-xs text-[#F5F4EF]/70">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#A3C1B7]" aria-hidden="true" />
                <span>Verified role authorization and protected library operations</span>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#A3C1B7]" aria-hidden="true" />
                <span>Audit-logged circulation, fine waivers, and policy edits</span>
              </div>
            </div>
          </div>
          <p className="text-xs text-[#F5F4EF]/50">
            READORA – Smart University Library System
          </p>
        </div>

        {/* Right Login Form */}
        <div className="flex flex-col justify-center px-4 py-12 sm:px-8 lg:col-span-7">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <Link to="/">
                <BrandLogo />
              </Link>
              <Link to="/student/login" className="text-xs font-medium text-[#55796F] hover:underline">
                Student Login
              </Link>
            </div>

            <div className="rounded-md border border-[#E5E3DC] bg-white p-7 sm:p-8">
              <div>
                <h2 className="text-2xl font-bold text-[#172B3A]">Administrator Login</h2>
                <p className="mt-1.5 text-sm text-[#828782]">
                  Sign in with your institutional staff email and password.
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
                    id="admin-email"
                    label="Institutional Email"
                    error={errors.email?.message}
                    required
                  >
                    <input
                      id="admin-email"
                      type="email"
                      autoComplete="email"
                      placeholder="librarian@university.edu"
                      className={INPUT_CLASS}
                      {...register('email')}
                    />
                  </FormField>

                  <FormField
                    id="admin-password"
                    label="Password"
                    error={errors.password?.message}
                    required
                  >
                    <div className="relative">
                      <input
                        id="admin-password"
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
                      <span>Remember institutional session</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-2 w-full rounded-md bg-[#172B3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60 transition-colors"
                  >
                    {isSubmitting ? 'Verifying Credentials...' : 'Sign In as Administrator'}
                  </button>
                </form>

              {IS_DEMO_MODE && (
                <div className="mt-6 rounded-md border border-[#C18A53]/35 bg-[#FBF6EE] p-3.5 text-xs text-[#6B471F]">
                  <p className="font-semibold">Demo Mode Preview Account</p>
                  <p className="mt-1 leading-relaxed">
                    Use <span className="font-mono">admin@readora.edu</span> with any 4+ character
                    preview passphrase to inspect the Administrator Portal.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setValue('email', 'admin@readora.edu');
                      setValue('password', 'demo-preview');
                    }}
                    className="mt-2 text-xs font-semibold text-[#172B3A] underline underline-offset-2 hover:text-[#55796F]"
                  >
                    Fill Demo Admin Email
                  </button>
                </div>
              )}

              <div className="mt-6 border-t border-[#E5E3DC] pt-4 text-center text-xs text-[#828782]">
                <p>New administrator accounts can only be provisioned by an existing administrator.</p>
                <p className="mt-2">
                  Other portals:{' '}
                  <Link to="/faculty/login" className="font-medium text-[#172B3A] hover:underline">
                    Faculty Login
                  </Link>
                  {' · '}
                  <Link to="/student/login" className="font-medium text-[#55796F] hover:underline">
                    Student Login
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
