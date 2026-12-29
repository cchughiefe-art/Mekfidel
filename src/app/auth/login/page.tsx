'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { loginSchema } from '@/lib/utils/validators';
import { ArrowLeft, Loader2, Lock, Smartphone, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';

type LoginData = { email: string; password: string };

const labelClass = 'block text-sm font-semibold text-ink-900';
const fieldClass =
  'min-h-[3.25rem] w-full rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-ink-950 placeholder:text-slate-400 transition focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/20 aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus:ring-red-500/20';
const errorClass = 'text-sm font-medium text-red-600';

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<LoginData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginData) => {
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

      if (error) throw error;

      toast.success('Welcome back!');
      const destination = new URLSearchParams(window.location.search).get('next');
      router.push(destination?.startsWith('/admin') ? destination : '/admin/dashboard');
      router.refresh();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '';
      toast.error(
        /fetch|network|load failed/i.test(message)
          ? 'Cannot reach the shop database right now. It may be paused — restore it in Supabase, wait a minute, then try again.'
          : message || 'Invalid credentials',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center overflow-hidden bg-ink-950 px-4 py-12 text-white sm:px-6">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-accent-500/10 blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-5xl">
        <div className="grid overflow-hidden rounded-3xl bg-white text-ink-950 shadow-2xl md:grid-cols-2">
          {/* Brand panel */}
          <div className="relative hidden flex-col justify-between overflow-hidden bg-ink-900 p-10 text-white md:flex lg:p-12">
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
                backgroundSize: '44px 44px',
              }}
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-primary-500/25 blur-3xl"
            />
            <div className="relative">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-600 shadow-lg shadow-primary-950/30">
                <Smartphone className="h-8 w-8 text-white" aria-hidden="true" />
              </div>
              <p className="mt-8 text-xs font-bold uppercase tracking-[0.22em] text-primary-300">
                Mekfidel Communication
              </p>
              <h2 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight lg:text-4xl">
                Run the shop,
                <br />
                from one dashboard<span className="text-accent-400">.</span>
              </h2>
              <p className="mt-4 max-w-sm leading-relaxed text-white/70">
                Manage products, orders and storefront content for the Mekfidel
                shop.
              </p>
            </div>
            <p className="relative mt-12 border-t border-white/10 pt-6 text-sm leading-relaxed text-white/60">
              Phone repair tools, replacement screens and spare parts — Alaba
              International Market, Lagos.
            </p>
          </div>

          {/* Form panel */}
          <div className="p-8 sm:p-10 lg:p-12">
            <div className="mb-8 flex items-center gap-4 md:hidden">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-600">
                <Smartphone className="h-7 w-7 text-white" aria-hidden="true" />
              </div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary-600">
                Mekfidel Communication
              </p>
            </div>

            <p className="mb-3 hidden text-xs font-bold uppercase tracking-[0.22em] text-primary-600 md:block">
              Admin
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-ink-950">
              Admin Login
            </h1>
            <p className="mt-2 leading-relaxed text-slate-500">
              Sign in to your dashboard
            </p>

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="mt-8 space-y-5"
              noValidate
            >
              <div className="space-y-2">
                <label htmlFor="login-email" className={labelClass}>
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@example.com"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'login-email-error' : undefined}
                  className={fieldClass}
                  {...register('email')}
                />
                {errors.email && (
                  <p id="login-email-error" role="alert" className={errorClass}>
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="login-password" className={labelClass}>
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    aria-invalid={!!errors.password}
                    aria-describedby={
                      errors.password ? 'login-password-error' : undefined
                    }
                    className={`${fieldClass} pr-14`}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition hover:bg-primary-50 hover:text-primary-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p id="login-password-error" role="alert" className={errorClass}>
                    {errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[3.5rem] w-full items-center justify-center gap-2 rounded-2xl bg-primary-600 px-8 py-4 text-lg font-bold text-white transition hover:bg-primary-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/40 active:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Lock className="h-5 w-5" aria-hidden="true" />
                )}
                Sign In
              </button>
            </form>

            <div className="mt-6 text-center">
              <Link
                href="/auth/forgot-password"
                className="inline-flex min-h-[2.75rem] items-center rounded-lg px-3 py-2 text-sm font-semibold text-primary-700 underline-offset-4 transition hover:text-primary-800 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                Forgot Password?
              </Link>
            </div>
          </div>
        </div>

        <p className="mt-8 text-center">
          <Link
            href="/"
            className="inline-flex min-h-[2.75rem] items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-white/70 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Website
          </Link>
        </p>
      </div>
    </div>
  );
}
