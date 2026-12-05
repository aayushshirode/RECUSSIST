import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react'
import { authApi } from '../api/auth'
import { extractApiError } from '../api/client'
import { BrandLogo } from '../components/common/BrandLogo'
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
  const [cooldown, setCooldown] = useState(0)
  const [registrationToken, setRegistrationToken] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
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

  const specOptions = SPECIALIZATIONS_BY_PROFESSION[selectedProfession] || []

  useEffect(() => {
    if (specOptions.length > 0 && !specOptions.includes(selectedSpecChoice) && selectedSpecChoice !== '__CUSTOM__') {
      form1.setValue('specialization_choice', specOptions[0])
    }
  }, [selectedProfession, specOptions, selectedSpecChoice, form1])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const handleStep1Submit = async (values: Step1Form) => {
    setErrorMsg('')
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
      setOtpDigits('')
      setStep(2)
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
      setErrorMsg('Please enter the 6-digit numeric OTP.')
      return
    }
    setErrorMsg('')
    setSubmitting(true)
    try {
      const res = await authApi.verifyRegistrationOtp(otpChallenge.challenge_token, otpDigits)
      setRegistrationToken(res.registration_token)
      setStep(3)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendOtp = async () => {
    if (!otpChallenge || cooldown > 0) return
    setErrorMsg('')
    setSubmitting(true)
    try {
      const challenge = await authApi.resendRegistrationOtp(otpChallenge.challenge_token)
      setOtpChallenge(challenge)
      setCooldown(challenge.resend_cooldown_seconds)
      setOtpDigits('')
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
      applyAuthResponse(authRes)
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

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-2xl">
        <div className="flex items-center justify-between">
          <Link to="/">
            <BrandLogo />
          </Link>
          <Link to="/login" className="text-sm font-semibold text-electric-500 hover:text-navy-700">
            Already registered? Sign In
          </Link>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
          {/* Progress Stepper */}
          <div className="mb-8 grid grid-cols-3 gap-3 border-b border-slate-100 pb-6">
            {[
              { id: 1, title: 'Personal Details', icon: UserCheck },
              { id: 2, title: 'Mobile Verification', icon: Smartphone },
              { id: 3, title: 'Account Security', icon: KeyRound },
            ].map((item) => {
              const active = step === item.id
              const done = step > item.id
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-xs font-semibold transition ${
                    active
                      ? 'border-electric-400 bg-electric-50 text-navy-900'
                      : done
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
                  }`}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.title}</span>
                </div>
              )
            })}
          </div>

          {errorMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={form1.handleSubmit(handleStep1Submit)} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-navy-900">
                  Create Your RECUSSIST Account
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Step 1 of 3 — Enter your personal and academic/professional profile details.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    {...form1.register('full_name')}
                    placeholder="e.g., Aarav Sharma"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
                  />
                  {form1.formState.errors.full_name && (
                    <p className="mt-1 text-xs text-red-600">
                      {form1.formState.errors.full_name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                  <input
                    type="email"
                    {...form1.register('email')}
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
                  />
                  {form1.formState.errors.email && (
                    <p className="mt-1 text-xs text-red-600">{form1.formState.errors.email.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Date of Birth</label>
                  <input
                    type="date"
                    {...form1.register('date_of_birth')}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
                  />
                  {form1.formState.errors.date_of_birth && (
                    <p className="mt-1 text-xs text-red-600">
                      {form1.formState.errors.date_of_birth.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Mobile Number (for OTP)
                  </label>
                  <div className="mt-1 flex gap-2">
                    <select
                      {...form1.register('country_code')}
                      className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none"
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
                      className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
                    />
                  </div>
                  {form1.formState.errors.mobile_number && (
                    <p className="mt-1 text-xs text-red-600">
                      {form1.formState.errors.mobile_number.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Occupation</label>
                  <select
                    {...form1.register('occupation')}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none"
                  >
                    {OCCUPATION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Profession</label>
                  <select
                    {...form1.register('profession')}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none"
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
                <label className="block text-xs font-semibold text-slate-700">
                  Specialization ({selectedProfession})
                </label>
                <select
                  {...form1.register('specialization_choice')}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none"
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
                  <label className="block text-xs font-semibold text-slate-700">
                    Custom Specialization
                  </label>
                  <input
                    {...form1.register('custom_specialization')}
                    placeholder="Enter your exact specialization"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
                  />
                  {form1.formState.errors.custom_specialization && (
                    <p className="mt-1 text-xs text-red-600">
                      {form1.formState.errors.custom_specialization.message}
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Continue to Mobile Verification <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {step === 2 && otpChallenge && (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-navy-900">
                  Verify Your Mobile Number
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Enter the 6-digit verification code sent to{' '}
                  <span className="font-semibold text-navy-900">{otpChallenge.masked_mobile}</span>.
                  Code expires in 5 minutes.
                </p>
              </div>

              {otpChallenge.delivery_mode === 'development' && otpChallenge.dev_otp && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                  <p className="font-bold">Development Testing Mode Notice</p>
                  <p className="mt-1">{otpChallenge.notice}</p>
                  <p className="mt-2 font-mono text-sm font-bold text-navy-900">
                    Test OTP: {otpChallenge.dev_otp}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">6-Digit OTP Code</label>
                <input
                  value={otpDigits}
                  onChange={(e) => setOtpDigits(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit OTP"
                  inputMode="numeric"
                  maxLength={6}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.5em] text-navy-900 focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-navy-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Edit Personal Details
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || submitting}
                  onClick={handleResendOtp}
                  className="font-semibold text-electric-500 hover:text-navy-700 disabled:text-slate-400"
                >
                  {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting || otpDigits.length !== 6}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Verify OTP & Continue <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={form3.handleSubmit(handleStep3Submit)} className="space-y-5">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" /> Mobile Number Verified
                </div>
                <h1 className="mt-3 font-display text-2xl font-bold text-navy-900">
                  Set Your Account Password
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Step 3 of 3 — Create a strong password secured with Argon2id hashing.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Enter Password</label>
                <input
                  type="password"
                  {...form3.register('password')}
                  placeholder="Create a strong password"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
                />
                {form3.formState.errors.password && (
                  <p className="mt-1 text-xs text-red-600">
                    {form3.formState.errors.password.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-1.5 rounded-xl bg-slate-50 p-3.5 sm:grid-cols-2">
                {passwordRules.map((rule) => (
                  <div
                    key={rule.label}
                    className={`flex items-center gap-2 text-xs font-medium ${
                      rule.ok ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    <CheckCircle2
                      className={`h-3.5 w-3.5 ${rule.ok ? 'text-emerald-600' : 'text-slate-300'}`}
                    />
                    <span>{rule.label}</span>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Confirm Password</label>
                <input
                  type="password"
                  {...form3.register('confirm_password')}
                  placeholder="Re-enter your password"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
                />
                {form3.formState.errors.confirm_password && (
                  <p className="mt-1 text-xs text-red-600">
                    {form3.formState.errors.confirm_password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-electric-500 py-3 text-sm font-semibold text-white transition hover:bg-navy-700 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  'Complete Registration & Enter Dashboard'
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
