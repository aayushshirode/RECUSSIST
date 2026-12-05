import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react'
import { authApi } from '../api/auth'
import { extractApiError } from '../api/client'
import { OtpPinInput } from '../components/auth/OtpPinInput'
import { BrandLogo } from '../components/common/BrandLogo'
import { GlobalFooter } from '../components/common/GlobalFooter'
import { ThemeSwitcher } from '../components/common/ThemeSwitcher'
import {
  COUNTRY_CODES,
  OCCUPATION_OPTIONS,
  PROFESSION_OPTIONS,
  SPECIALIZATIONS_BY_PROFESSION,
} from '../constants/registration'
import { useAuth } from '../context/AuthContext'
import type { OtpChallenge } from '../types'

const step1Schema = z.object({
  full_name: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  date_of_birth: z.string().min(1, 'Date of birth is required'),
  country_code: z.string().min(2, 'Select country code'),
  mobile_number: z
    .string()
    .regex(/^\d{6,15}$/, 'Enter 6 to 15 digits without spaces or symbols'),
  occupation: z.enum(OCCUPATION_OPTIONS),
  profession: z.enum(PROFESSION_OPTIONS),
  specialization_choice: z.string().min(1, 'Select or enter specialization'),
  custom_specialization: z.string().optional(),
})

type Step1Form = z.infer<typeof step1Schema>

const step3Schema = z
  .object({
    password: z
      .string()
      .min(8, 'Minimum 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[a-z]/, 'Include at least one lowercase letter')
      .regex(/\d/, 'Include at least one number')
      .regex(/[^A-Za-z0-9]/, 'Include at least one special character'),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })

type Step3Form = z.infer<typeof step3Schema>

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { applyAuthResponse } = useAuth()

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [step1Payload, setStep1Payload] = useState<{
    full_name: string
    email: string
    date_of_birth: string
    country_code: string
    mobile_number: string
    occupation: string
    profession: string
    specialization: string
  } | null>(null)
  const [otpChallenge, setOtpChallenge] = useState<OtpChallenge | null>(null)
  const [otpDigits, setOtpDigits] = useState('')
  const [expiryCountdown, setExpiryCountdown] = useState(0)
  const [cooldown, setCooldown] = useState(0)
  const [registrationToken, setRegistrationToken] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [statusMsg, setStatusMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const form1 = useForm<Step1Form>({
    resolver: zodResolver(step1Schema),
    defaultValues: {
      country_code: '+91',
      occupation: 'Student',
      profession: 'Engineering',
      specialization_choice: 'Computer Science and Engineering',
      custom_specialization: '',
    },
  })

  const form3 = useForm<Step3Form>({
    resolver: zodResolver(step3Schema),
  })

  const selectedProfession = form1.watch('profession')
  const selectedSpecChoice = form1.watch('specialization_choice')
  const passwordVal = form3.watch('password') || ''
  const confirmVal = form3.watch('confirm_password') || ''
  const specOptions = SPECIALIZATIONS_BY_PROFESSION[selectedProfession] || []

  // Guard URL ?step= param so users cannot jump to unauthorized verification/security steps
  useEffect(() => {
    const urlStep = Number(searchParams.get('step') || '1')
    if (urlStep === 1 && step !== 1) setStep(1)
    else if (urlStep === 2 && otpChallenge && step !== 2) setStep(2)
    else if (urlStep === 3 && registrationToken && step !== 3) setStep(3)
    else if (urlStep > 1 && !otpChallenge) {
      setStep(1)
      setSearchParams({ step: '1' }, { replace: true })
    }
  }, [searchParams, otpChallenge, registrationToken])

  const goToStep = (next: 1 | 2 | 3) => {
    setErrorMsg('')
    setStatusMsg('')
    setStep(next)
    setSearchParams({ step: String(next) })
  }

  useEffect(() => {
    if (
      specOptions.length > 0 &&
      !specOptions.includes(selectedSpecChoice) &&
      selectedSpecChoice !== '__CUSTOM__'
    ) {
      form1.setValue('specialization_choice', specOptions[0])
    }
  }, [selectedProfession, specOptions, selectedSpecChoice, form1])

  useEffect(() => {
    if (cooldown <= 0 && expiryCountdown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1))
      setExpiryCountdown((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown, expiryCountdown])

  const handleStep1Submit = async (values: Step1Form) => {
    setErrorMsg('')
    setStatusMsg('')
    const resolvedSpec =
      values.specialization_choice === '__CUSTOM__'
        ? (values.custom_specialization || '').trim()
        : values.specialization_choice

    if (resolvedSpec.length < 2) {
      form1.setError('custom_specialization', {
        message: 'Please enter your specialization (minimum 2 characters)',
      })
      return
    }

    const payload = {
      full_name: values.full_name.trim(),
      email: values.email.trim().toLowerCase(),
      date_of_birth: values.date_of_birth,
      country_code: values.country_code,
      mobile_number: values.mobile_number.trim(),
      occupation: values.occupation,
      profession: values.profession,
      specialization: resolvedSpec,
    }

    setSubmitting(true)
    try {
      const challenge = await authApi.requestRegistrationOtp(payload)
      setStep1Payload(payload)
      setOtpChallenge(challenge)
      setCooldown(challenge.resend_cooldown_seconds)
      setExpiryCountdown(challenge.expires_in_seconds)
      setOtpDigits('')
      goToStep(2)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!otpChallenge) return
    if (!/^\d{6}$/.test(otpDigits)) {
      setErrorMsg('Please enter all 6 numeric digits of the verification code.')
      return
    }
    setErrorMsg('')
    setSubmitting(true)
    try {
      const res = await authApi.verifyRegistrationOtp(otpChallenge.challenge_token, otpDigits)
      setRegistrationToken(res.registration_token)
      setStatusMsg(`Verified mobile number ${res.masked_mobile}.`)
      goToStep(3)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendOtp = async () => {
    if (!otpChallenge || cooldown > 0) return
    setErrorMsg('')
    setStatusMsg('')
    setSubmitting(true)
    try {
      const challenge = await authApi.resendRegistrationOtp(otpChallenge.challenge_token)
      setOtpChallenge(challenge)
      setCooldown(challenge.resend_cooldown_seconds)
      setExpiryCountdown(challenge.expires_in_seconds)
      setOtpDigits('')
      setStatusMsg('A fresh verification code has been issued.')
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleStep3Submit = async (values: Step3Form) => {
    if (!step1Payload || !registrationToken) return
    setErrorMsg('')
    setSubmitting(true)
    try {
      const authRes = await authApi.completeRegistration({
        ...step1Payload,
        registration_token: registrationToken,
        password: values.password,
        confirm_password: values.confirm_password,
      })
      applyAuthResponse(authRes, false)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const passwordRules = [
    { ok: passwordVal.length >= 8, label: 'At least 8 characters' },
    { ok: /[A-Z]/.test(passwordVal), label: 'Uppercase letter (A-Z)' },
    { ok: /[a-z]/.test(passwordVal), label: 'Lowercase letter (a-z)' },
    { ok: /\d/.test(passwordVal), label: 'Number (0-9)' },
    { ok: /[^A-Za-z0-9]/.test(passwordVal), label: 'Special character (!@#$...)' },
  ]
  const passedCount = passwordRules.filter((r) => r.ok).length

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${m}:${s.toString().padStart(2, '0')}`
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
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <Link to="/">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-3">
            <ThemeSwitcher compact />
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:opacity-80"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="w-full max-w-2xl rounded-2xl border p-6 sm:p-8 shadow-card theme-surface animate-page-enter">
          {/* Progress Stepper */}
          <div
            className="mb-7 grid grid-cols-1 gap-2.5 border-b pb-6 sm:grid-cols-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {[
              { id: 1, title: '1. Personal Details', icon: UserCheck },
              { id: 2, title: '2. Mobile Verification', icon: Smartphone },
              { id: 3, title: '3. Account Security', icon: KeyRound },
            ].map((item) => {
              const active = step === item.id
              const done = step > item.id
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition"
                  style={{
                    backgroundColor: active
                      ? 'var(--accent-soft)'
                      : done
                      ? 'rgba(16, 185, 129, 0.12)'
                      : 'var(--bg-surface-alt)',
                    borderColor: active
                      ? 'var(--accent-primary)'
                      : done
                      ? '#10b981'
                      : 'var(--border-subtle)',
                    color: active
                      ? 'var(--accent-text)'
                      : done
                      ? '#10b981'
                      : 'var(--text-muted)',
                  }}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.title}</span>
                </div>
              )
            })}
          </div>

          {errorMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={form1.handleSubmit(handleStep1Submit)} className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-extrabold">
                  Create Your RECUSSIST Account
                </h1>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Enter your personal and academic or professional profile details.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    {...form1.register('full_name')}
                    placeholder="e.g., Aarav Sharma"
                    className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:outline-none focus:ring-2"
                  />
                  {form1.formState.errors.full_name && (
                    <p className="mt-1 text-xs text-red-500">
                      {form1.formState.errors.full_name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    {...form1.register('email')}
                    placeholder="you@example.com"
                    className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:outline-none focus:ring-2"
                  />
                  {form1.formState.errors.email && (
                    <p className="mt-1 text-xs text-red-500">
                      {form1.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Date of Birth <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    {...form1.register('date_of_birth')}
                    className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:outline-none focus:ring-2"
                  />
                  {form1.formState.errors.date_of_birth && (
                    <p className="mt-1 text-xs text-red-500">
                      {form1.formState.errors.date_of_birth.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Mobile Number (for OTP) <span className="text-red-500">*</span>
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <select
                      {...form1.register('country_code')}
                      aria-label="Country code"
                      className="h-11 w-32 shrink-0 rounded-xl border px-2.5 text-sm focus:outline-none focus:ring-2"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      {...form1.register('mobile_number')}
                      placeholder="9876543210"
                      inputMode="numeric"
                      className="h-11 min-w-0 flex-1 rounded-xl border px-3.5 text-sm focus:outline-none focus:ring-2"
                    />
                  </div>
                  {form1.formState.errors.mobile_number && (
                    <p className="mt-1 text-xs text-red-500">
                      {form1.formState.errors.mobile_number.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Occupation <span className="text-red-500">*</span>
                  </label>
                  <select
                    {...form1.register('occupation')}
                    className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:outline-none focus:ring-2"
                  >
                    {OCCUPATION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Profession <span className="text-red-500">*</span>
                  </label>
                  <select
                    {...form1.register('profession')}
                    className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:outline-none focus:ring-2"
                  >
                    {PROFESSION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Specialization ({selectedProfession}) <span className="text-red-500">*</span>
                </label>
                <select
                  {...form1.register('specialization_choice')}
                  className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:outline-none focus:ring-2"
                >
                  {specOptions.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                  <option value="__CUSTOM__">Other / Enter Custom Specialization</option>
                </select>
              </div>

              {selectedSpecChoice === '__CUSTOM__' && (
                <div>
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Custom Specialization <span className="text-red-500">*</span>
                  </label>
                  <input
                    {...form1.register('custom_specialization')}
                    placeholder="Enter your exact specialization"
                    className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:outline-none focus:ring-2"
                  />
                  {form1.formState.errors.custom_specialization && (
                    <p className="mt-1 text-xs text-red-500">
                      {form1.formState.errors.custom_specialization.message}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold hover:underline"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Already have an account? Sign In
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold theme-btn-primary disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Continue to Mobile Verification <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {step === 2 && otpChallenge && (
            <form onSubmit={handleVerifyOtp} className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-extrabold">
                  Verify Your Mobile Number
                </h1>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Enter or paste the 6-digit verification code for{' '}
                  <span className="font-semibold">{otpChallenge.masked_mobile}</span>.
                </p>
                <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Code expires in{' '}
                  <span className="font-mono font-semibold">{formatTimer(expiryCountdown)}</span>
                </p>
              </div>

              {otpChallenge.delivery_mode === 'development' && otpChallenge.dev_otp && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                  <p className="font-bold">Development Testing Mode Notice</p>
                  <p className="mt-1">{otpChallenge.notice}</p>
                  <p className="mt-2 font-mono text-sm font-bold">
                    Test OTP: {otpChallenge.dev_otp}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-2 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Enter 6-Digit Verification Code (Paste supported)
                </label>
                <OtpPinInput value={otpDigits} onChange={setOtpDigits} disabled={submitting} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition hover:opacity-80"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Previous Step (Edit Details)
                </button>

                <button
                  type="button"
                  disabled={cooldown > 0 || submitting}
                  onClick={handleResendOtp}
                  className="font-semibold hover:underline disabled:opacity-50"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting || otpDigits.length !== 6}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold theme-btn-primary disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Verify OTP &amp; Continue <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={form3.handleSubmit(handleStep3Submit)} className="space-y-5">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-500">
                  <ShieldCheck className="h-3.5 w-3.5" /> Mobile Number Verified
                </div>
                <h1 className="mt-3 font-display text-2xl font-extrabold">
                  Account Security Setup
                </h1>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Create a strong password protected by Argon2id hashing.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Enter Password <span className="text-red-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    {...form3.register('password')}
                    placeholder="Create a strong password"
                    className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm focus:outline-none focus:ring-2"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
                {form3.formState.errors.password && (
                  <p className="mt-1 text-xs text-red-500">
                    {form3.formState.errors.password.message}
                  </p>
                )}
              </div>

              {/* Password strength bar */}
              <div>
                <div className="mb-1.5 flex justify-between text-[11px] font-semibold">
                  <span style={{ color: 'var(--text-muted)' }}>Password Strength</span>
                  <span
                    className={
                      passedCount >= 5
                        ? 'text-emerald-500'
                        : passedCount >= 3
                        ? 'text-amber-500'
                        : 'text-red-500'
                    }
                  >
                    {passedCount === 5 ? 'Strong' : passedCount >= 3 ? 'Moderate' : 'Weak'}
                  </span>
                </div>
                <div
                  className="h-1.5 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-surface-alt)' }}
                >
                  <div
                    className={`h-full transition-all duration-200 ${
                      passedCount >= 5
                        ? 'bg-emerald-500'
                        : passedCount >= 3
                        ? 'bg-amber-500'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${(passedCount / 5) * 100}%` }}
                  />
                </div>
              </div>

              <div
                className="grid grid-cols-1 gap-1.5 rounded-xl border p-3.5 sm:grid-cols-2"
                style={{
                  backgroundColor: 'var(--bg-surface-alt)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {passwordRules.map((rule) => (
                  <div
                    key={rule.label}
                    className={`flex items-center gap-2 text-xs font-medium ${
                      rule.ok ? 'text-emerald-500' : ''
                    }`}
                    style={!rule.ok ? { color: 'var(--text-muted)' } : undefined}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{rule.label}</span>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    {...form3.register('confirm_password')}
                    placeholder="Re-enter your password"
                    className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm focus:outline-none focus:ring-2"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirm ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
                {confirmVal && passwordVal !== confirmVal && (
                  <p className="mt-1 text-xs text-red-500">Passwords do not match yet.</p>
                )}
                {form3.formState.errors.confirm_password && (
                  <p className="mt-1 text-xs text-red-500">
                    {form3.formState.errors.confirm_password.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition hover:opacity-80"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Previous Step
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold theme-btn-primary disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    'Complete Registration & Enter Workspace'
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>

      <GlobalFooter />
    </div>
  )
}
