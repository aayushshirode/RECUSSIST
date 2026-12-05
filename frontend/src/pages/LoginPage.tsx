import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Shield,
} from 'lucide-react'
import { authApi } from '../api/auth'
import { extractApiError, tokenStorage } from '../api/client'
import { OtpPinInput } from '../components/auth/OtpPinInput'
import { BrandLogo } from '../components/common/BrandLogo'
import { GlobalFooter } from '../components/common/GlobalFooter'
import { ThemeSwitcher } from '../components/common/ThemeSwitcher'
import { useAuth } from '../context/AuthContext'
import type { AuthTokensResponse, OtpChallenge } from '../types'

const loginSchema = z.object({
  identifier: z.string().min(3, 'Enter your registered email or mobile number'),
  password: z.string().min(1, 'Enter your password'),
})

type LoginForm = z.infer<typeof loginSchema>

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { applyAuthResponse } = useAuth()
  const redirectTarget =
    (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/dashboard'

  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(() => tokenStorage.isRememberMe())
  const [twoFaChallenge, setTwoFaChallenge] = useState<OtpChallenge | null>(null)
  const [otpCode, setOtpCode] = useState('')

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const completeLoginNavigation = (resp: AuthTokensResponse) => {
    applyAuthResponse(resp, rememberMe)
    if (resp.user?.must_change_password) {
      navigate('/change-initial-password', { replace: true })
      return
    }
    if (resp.user?.role === 'ADMIN' && redirectTarget === '/dashboard') {
      navigate('/admin', { replace: true })
      return
    }
    navigate(redirectTarget, { replace: true })
  }

  const onSubmit = async (values: LoginForm) => {
    setErrorMsg('')
    setSubmitting(true)
    try {
      const resp = await authApi.login(values.identifier.trim(), values.password)
      if (resp.requires_2fa && resp.two_factor_challenge) {
        setTwoFaChallenge(resp.two_factor_challenge)
        setOtpCode('')
        return
      }
      completeLoginNavigation(resp)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const onVerify2Fa = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!twoFaChallenge || !/^\d{6}$/.test(otpCode)) {
      setErrorMsg('Enter all 6 digits of the verification code.')
      return
    }
    setErrorMsg('')
    setSubmitting(true)
    try {
      const resp = await authApi.verifyTwoFactor(twoFaChallenge.challenge_token, otpCode)
      completeLoginNavigation(resp)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col transition-colors duration-200"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
    >
      <header
        className="border-b px-4 py-3.5 sm:px-6 lg:px-8"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <Link to="/">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-3">
            <ThemeSwitcher compact />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:opacity-80"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md rounded-2xl border p-6 sm:p-8 shadow-card theme-surface animate-page-enter">
          {errorMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!twoFaChallenge ? (
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-extrabold">Welcome Back</h1>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Sign in with your email or verified mobile number.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Email or Mobile Number
                </label>
                <input
                  {...form.register('identifier')}
                  placeholder="you@example.com or +919876543210"
                  className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:outline-none focus:ring-2"
                />
                {form.formState.errors.identifier && (
                  <p className="mt-1 text-xs text-red-500">
                    {form.formState.errors.identifier.message}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold hover:underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1.5">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    {...form.register('password')}
                    placeholder="Enter your password"
                    className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm focus:outline-none focus:ring-2"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4.5 w-4.5" />
                    ) : (
                      <Eye className="h-4.5 w-4.5" />
                    )}
                  </button>
                </div>
                {form.formState.errors.password && (
                  <p className="mt-1 text-xs text-red-500">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              <label
                className="flex items-center gap-2 text-xs font-medium select-none"
                style={{ color: 'var(--text-secondary)' }}
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Remember me on this device
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold theme-btn-primary disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <LockKeyhole className="h-4 w-4" /> Sign In <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={onVerify2Fa} className="space-y-5">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
                <h1 className="font-display text-xl font-bold">Two-Factor Verification</h1>
              </div>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Enter the 6-digit verification code sent to{' '}
                <span className="font-semibold">{twoFaChallenge.masked_mobile}</span>.
              </p>

              {twoFaChallenge.delivery_mode === 'development' && twoFaChallenge.dev_otp && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-bold">Development Testing Mode Notice</p>
                  <p className="mt-1">{twoFaChallenge.notice}</p>
                  <p className="mt-1 font-mono text-sm font-bold">OTP: {twoFaChallenge.dev_otp}</p>
                </div>
              )}

              <OtpPinInput value={otpCode} onChange={setOtpCode} disabled={submitting} />

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setTwoFaChallenge(null)
                    setErrorMsg('')
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting || otpCode.length !== 6}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold theme-btn-primary disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify & Sign In'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            New to RECUSSIST?{' '}
            <Link
              to="/register"
              className="font-semibold hover:underline"
              style={{ color: 'var(--accent-text)' }}
            >
              Create an account
            </Link>
          </p>
        </div>
      </main>

      <GlobalFooter />
    </div>
  )
}
