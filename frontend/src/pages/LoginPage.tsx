import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, ArrowRight, Loader2, LockKeyhole, Shield } from 'lucide-react'
import { authApi } from '../api/auth'
import { extractApiError } from '../api/client'
import { BrandLogo } from '../components/common/BrandLogo'
import { useAuth } from '../context/AuthContext'
import type { OtpChallenge } from '../types'

const loginSchema = z.object({
  identifier: z.string().min(3, 'Enter your registered email or mobile number'),
  password: z.string().min(1, 'Enter your password'),
})

type LoginForm = z.infer<typeof loginSchema>

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { applyAuthResponse } = useAuth()
  const redirectTarget = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/dashboard'

  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [twoFaChallenge, setTwoFaChallenge] = useState<OtpChallenge | null>(null)
  const [otpCode, setOtpCode] = useState('')

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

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
      applyAuthResponse(resp)
      navigate(redirectTarget, { replace: true })
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const onVerify2Fa = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!twoFaChallenge || !/^\d{6}$/.test(otpCode)) {
      setErrorMsg('Enter the 6-digit verification code.')
      return
    }
    setErrorMsg('')
    setSubmitting(true)
    try {
      const resp = await authApi.verifyTwoFactor(twoFaChallenge.challenge_token, otpCode)
      applyAuthResponse(resp)
      navigate(redirectTarget, { replace: true })
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="flex justify-center">
          <Link to="/">
            <BrandLogo />
          </Link>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-7 shadow-card">
          {errorMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!twoFaChallenge ? (
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-navy-900">Welcome Back</h1>
                <p className="mt-1 text-sm text-slate-500">
                  Sign in with your email or verified mobile number.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Email or Mobile Number
                </label>
                <input
                  {...form.register('identifier')}
                  placeholder="you@example.com or +919876543210"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
                />
                {form.formState.errors.identifier && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.identifier.message}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-electric-500 hover:text-navy-700"
                  >
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  {...form.register('password')}
                  placeholder="Enter your password"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
                />
                {form.formState.errors.password && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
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
            <form onSubmit={onVerify2Fa} className="space-y-4">
              <div className="flex items-center gap-2 text-navy-900">
                <Shield className="h-5 w-5 text-electric-500" />
                <h1 className="font-display text-xl font-bold">Two-Factor Verification</h1>
              </div>
              <p className="text-sm text-slate-600">
                Enter the 6-digit OTP sent to{' '}
                <span className="font-semibold text-navy-900">{twoFaChallenge.masked_mobile}</span>.
              </p>

              {twoFaChallenge.delivery_mode === 'development' && twoFaChallenge.dev_otp && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-bold">Development Testing Mode</p>
                  <p className="mt-1 font-mono text-sm font-bold">OTP: {twoFaChallenge.dev_otp}</p>
                </div>
              )}

              <input
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.5em] text-navy-900 focus:border-electric-500 focus:outline-none"
              />

              <button
                type="submit"
                disabled={submitting || otpCode.length !== 6}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-electric-500 py-3 text-sm font-semibold text-white transition hover:bg-navy-700 disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify & Sign In'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-slate-500">
            New to RECUSSIST?{' '}
            <Link to="/register" className="font-semibold text-electric-500 hover:text-navy-700">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
