'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { loginSchema } from '@/lib/utils/validators';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Smartphone, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';

type LoginData = { email: string; password: string };

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaError, setMfaError] = useState('');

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

      // If this account has a verified TOTP factor, require the second
      // factor before entering admin (session is only AAL1 until verified).
      try {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const totp = factors?.totp?.find((f) => f.status === 'verified');
        if (totp) {
          setMfaFactorId(totp.id);
          return;
        }
      } catch {
        // MFA not enabled on the project: password sign-in stands.
      }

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

  const verifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId || mfaCode.length !== 6) return;
    setLoading(true);
    setMfaError('');
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaFactorId,
        code: mfaCode,
      });
      if (error) throw error;
      toast.success('Welcome back!');
      const destination = new URLSearchParams(window.location.search).get('next');
      router.push(destination?.startsWith('/admin') ? destination : '/admin/dashboard');
      router.refresh();
    } catch (error: unknown) {
      setMfaError(
        error instanceof Error ? error.message : 'That code did not match. Try the next code from your app.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center mx-auto mb-4">
            <Smartphone className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Login</h1>
          <p className="text-gray-500 mt-1">Sign in to your dashboard</p>
        </div>

        <div className="card p-8">
          {mfaFactorId ? (
            <form onSubmit={verifyMfa} className="space-y-5">
              <p className="text-sm text-gray-600">
                Two-factor authentication is on for this account. Enter the
                6-digit code from your authenticator app.
              </p>
              <Input
                label="Authenticator code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                error={mfaError || undefined}
                autoFocus
              />
              <Button variant="primary" className="w-full" size="lg" type="submit" loading={loading} disabled={mfaCode.length !== 6}>
                Verify and sign in
              </Button>
              <button
                type="button"
                className="w-full text-sm text-gray-500 hover:text-blue-600"
                onClick={async () => {
                  await createClient().auth.signOut();
                  setMfaFactorId(null);
                  setMfaCode('');
                }}
              >
                Use a different account
              </button>
            </form>
          ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <Input
              label="Email Address"
              type="email"
              placeholder="admin@example.com"
              {...register('email')}
              error={errors.email?.message}
            />
            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                {...register('password')}
                error={errors.password?.message}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-4 top-[42px] flex h-10 w-10 items-center justify-center text-gray-600 hover:text-gray-800"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <Button variant="primary" className="w-full" size="lg" type="submit" loading={loading}>
              Sign In
            </Button>
          </form>
          )}

          <div className="mt-6 text-center">
            <Link href="/auth/forgot-password" className="text-sm text-blue-600 hover:text-blue-700">
              Forgot Password?
            </Link>
          </div>
        </div>

        <p className="text-center mt-8">
          <Link href="/" className="text-sm text-gray-500 hover:text-blue-600">
            &larr; Back to Website
          </Link>
        </p>
      </div>
    </div>
  );
}
