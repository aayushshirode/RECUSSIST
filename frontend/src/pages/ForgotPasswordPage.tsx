import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react'
import { authApi } from '../api/auth'
import { extractApiError } from '../api/client'
import { OtpPinInput } from '../components/auth/OtpPinInput'
import { BrandLogo } from '../components/common/BrandLogo'
import { GlobalFooter } from '../components/common/GlobalFooter'
import { ThemeSwitcher } from '../components/common/ThemeSwitcher'
import type { OtpChallenge } from '../types'

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [identifier, setIdentifier] = useState('')
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null)
  const [otp, setOtp] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConf, setShowConf] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [doneMsg, setDoneMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setLoading(true)
    try {
      const res = await authApi.requestPasswordReset(identifier.trim())
      setChallenge(res)
      setStep(2)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!challenge || otp.length !== 6) return
    setErrorMsg('')
    setLoading(true)
    try {
      const res = await authApi.verifyPasswordResetOtp(challenge.challenge_token, otp)
      setResetToken(res.reset_token)
      setStep(3)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.')
      return
    }
    setLoading(true)
    try {
      await authApi.confirmPasswordReset(resetToken, newPassword, confirmPassword)
      setDoneMsg('Password reset complete. Redirecting to sign in...')
      setTimeout(() => navigate('/login'), 1400)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setLoading(false)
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
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md rounded-2xl border p-6 sm:p-8 shadow-card theme-surface animate-page-enter">
          <h1 className="font-display text-2xl font-extrabold">Reset Password</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Recover access securely using verified mobile OTP.
          </p>

          {errorMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {doneMsg && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{doneMsg}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleRequestOtp} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Registered Email or Mobile Number
                </label>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter email or mobile"
                  required
                  className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold theme-btn-primary disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Verification OTP'}
              </button>
            </form>
          )}

          {step === 2 && challenge && (
            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-5">
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Enter the 6-digit OTP sent to{' '}
                <span className="font-semibold">{challenge.masked_mobile}</span>.
              </p>
              {challenge.delivery_mode === 'development' && challenge.dev_otp && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-bold">Development Testing Mode</p>
                  <p className="mt-1 font-mono text-sm font-bold">OTP: {challenge.dev_otp}</p>
                </div>
              )}
              <OtpPinInput value={otp} onChange={setOtp} disabled={loading} />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1)
                    setErrorMsg('')
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Previous Step
                </button>
              </div>
              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold theme-btn-primary disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify OTP'}
              </button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleResetConfirm} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  New Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showNew ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    required
                    className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    className="absolute right-3 top-3 text-slate-400"
                  >
                    {showNew ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Confirm New Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showConf ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    required
                    className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConf((v) => !v)}
                    className="absolute right-3 top-3 text-slate-400"
                  >
                    {showConf ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold theme-btn-primary disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </main>

      <GlobalFooter />
    </div>
  )
}
