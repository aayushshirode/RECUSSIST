import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  ShieldAlert,
} from 'lucide-react'
import { workspaceApi } from '../api/workspace'
import { extractApiError } from '../api/client'
import { BrandLogo } from '../components/common/BrandLogo'
import { GlobalFooter } from '../components/common/GlobalFooter'
import { ThemeSwitcher } from '../components/common/ThemeSwitcher'
import { useAuth } from '../context/AuthContext'

export const ForcePasswordChangePage: React.FC = () => {
  const { user, refreshUser, logout } = useAuth()
  const navigate = useNavigate()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurr, setShowCurr] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConf, setShowConf] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const passwordRules = [
    { ok: newPassword.length >= 8, label: 'Minimum 8 characters' },
    { ok: /[A-Z]/.test(newPassword), label: 'Uppercase letter (A-Z)' },
    { ok: /[a-z]/.test(newPassword), label: 'Lowercase letter (a-z)' },
    { ok: /\d/.test(newPassword), label: 'Number (0-9)' },
    { ok: /[^A-Za-z0-9]/.test(newPassword), label: 'Special character' },
  ]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.')
      return
    }
    setSubmitting(true)
    try {
      const updated = await workspaceApi.changeInitialPassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      await refreshUser()
      navigate(updated.role === 'ADMIN' ? '/admin' : '/dashboard', { replace: true })
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
    >
      <header
        className="border-b px-4 py-3.5 sm:px-6"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <BrandLogo />
          <div className="flex items-center gap-3">
            <ThemeSwitcher compact />
            <button
              onClick={async () => {
                await logout()
                navigate('/login')
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold text-red-500 hover:bg-red-500/10"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div
          className="w-full max-w-lg rounded-2xl border p-6 sm:p-8 shadow-card theme-surface animate-page-enter"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-600">
            <ShieldAlert className="h-4 w-4" /> Security Action Required
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold">
            Change Your Initial Password
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Signed in as <span className="font-semibold">{user?.email}</span>. For security, you
            must replace the initial provisioned password before accessing Recussist.
          </p>

          {errorMsg && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Current / Initial Password
              </label>
              <div className="relative mt-1.5">
                <input
                  type={showCurr ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  required
                  className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm focus:outline-none focus:ring-2"
                />
                <button
                  type="button"
                  onClick={() => setShowCurr((v) => !v)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  aria-label={showCurr ? 'Hide password' : 'Show password'}
                >
                  {showCurr ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                </button>
              </div>
            </div>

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
                  className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm focus:outline-none focus:ring-2"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                >
                  {showNew ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                </button>
              </div>
            </div>

            <div
              className="grid grid-cols-1 gap-1.5 rounded-xl border p-3.5 sm:grid-cols-2"
              style={{ backgroundColor: 'var(--bg-surface-alt)', borderColor: 'var(--border-subtle)' }}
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
                Confirm New Password
              </label>
              <div className="relative mt-1.5">
                <input
                  type={showConf ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  required
                  className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm focus:outline-none focus:ring-2"
                />
                <button
                  type="button"
                  onClick={() => setShowConf((v) => !v)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  aria-label={showConf ? 'Hide password' : 'Show password'}
                >
                  {showConf ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold theme-btn-primary disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <KeyRound className="h-4 w-4" /> Update Password & Continue
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      <GlobalFooter />
    </div>
  )
}
