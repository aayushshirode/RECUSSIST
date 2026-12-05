import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  KeyRound,
  Loader2,
  MonitorSmartphone,
  Shield,
  Trash2,
} from 'lucide-react'
import { authApi } from '../api/auth'
import { workspaceApi } from '../api/workspace'
import { extractApiError, tokenStorage } from '../api/client'
import { useAuth } from '../context/AuthContext'

export const SettingsPage: React.FC = () => {
  const { user, refreshUser, logout } = useAuth()
  const navigate = useNavigate()

  const [settingsData, setSettingsData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Password form
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Account deletion
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteConfirmText, setDeleteConfirmText] = useState('')

  const loadSettings = async () => {
    setLoading(true)
    try {
      const res = await workspaceApi.getSettings()
      setSettingsData(res)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const handleToggle2Fa = async () => {
    setErrorMsg('')
    setSuccessMsg('')
    try {
      const updated = await workspaceApi.toggleTwoFactor(!user?.two_factor_enabled)
      await refreshUser()
      setSuccessMsg(
        `Two-Factor Authentication ${updated.two_factor_enabled ? 'enabled' : 'disabled'}.`
      )
      loadSettings()
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    try {
      await workspaceApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccessMsg('Password changed successfully.')
      loadSettings()
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  const handleExport = async () => {
    try {
      const payload = await workspaceApi.exportAccountData()
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `recussist_account_export_${user?.id}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    try {
      await workspaceApi.deleteAccount(deletePassword, deleteConfirmText)
      tokenStorage.clear()
      await logout()
      navigate('/')
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-electric-500" />
        Loading settings...
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-navy-900">
          Security & Account Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage password security, Two-Factor Authentication, active Oracle sessions, and data
          portability.
        </p>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Two-Factor Authentication */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <div className="flex items-start gap-3">
          <Shield className="mt-0.5 h-5 w-5 text-electric-500" />
          <div>
            <h2 className="font-display text-base font-bold text-navy-900">
              Two-Factor Authentication (Mobile OTP)
            </h2>
            <p className="text-xs text-slate-500">
              Require a 6-digit SMS verification code when signing in from any device.
            </p>
          </div>
        </div>
        <button
          onClick={handleToggle2Fa}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            user?.two_factor_enabled
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'bg-navy-900 text-white hover:bg-navy-800'
          }`}
        >
          {user?.two_factor_enabled ? '2FA Enabled (Click to Disable)' : 'Enable 2FA'}
        </button>
      </div>

      {/* Change Password */}
      <form
        onSubmit={handlePasswordChange}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-electric-500" />
          <h2 className="font-display text-base font-bold text-navy-900">Change Password</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="password"
            placeholder="Current Password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
          <input
            type="password"
            placeholder="New Password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
          <input
            type="password"
            placeholder="Confirm New Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
        >
          Update Password
        </button>
      </form>

      {/* Active Sessions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MonitorSmartphone className="h-5 w-5 text-electric-500" />
            <h2 className="font-display text-base font-bold text-navy-900">Active Sessions</h2>
          </div>
          <button
            onClick={async () => {
              await authApi.logoutAll()
              tokenStorage.clear()
              navigate('/login')
            }}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            Sign Out All Devices
          </button>
        </div>

        <div className="space-y-2">
          {(settingsData?.active_sessions || []).map((s: any) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
            >
              <div>
                <p className="font-semibold text-navy-900">
                  IP: {s.ip_address || 'Unknown'}{' '}
                  {s.is_current && (
                    <span className="ml-2 rounded-full bg-electric-100 px-2 py-0.5 text-[10px] font-bold text-navy-700">
                      Current Session
                    </span>
                  )}
                </p>
                <p className="text-slate-500 truncate max-w-md">{s.user_agent || 'Web client'}</p>
              </div>
              {!s.is_current && (
                <button
                  onClick={async () => {
                    await workspaceApi.revokeSession(s.id)
                    loadSettings()
                  }}
                  className="text-red-600 font-semibold hover:underline"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Data Export & Account Deletion */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft space-y-3">
          <h2 className="font-display text-base font-bold text-navy-900">Export Personal Data</h2>
          <p className="text-xs text-slate-600">
            Download your profile, resume versions, structured sections, and ATS report history in
            portable JSON format.
          </p>
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-electric-500" /> Download My Data Export
          </button>
        </div>

        <form
          onSubmit={handleDeleteAccount}
          className="rounded-2xl border border-red-200 bg-red-50/40 p-6 space-y-3"
        >
          <div className="flex items-center gap-2 text-red-700">
            <Trash2 className="h-4.5 w-4.5" />
            <h2 className="font-display text-base font-bold">Delete Account</h2>
          </div>
          <p className="text-xs text-red-700">
            Permanently removes your account, resume files, and Oracle records. Type{' '}
            <span className="font-mono font-bold">DELETE MY ACCOUNT</span> to confirm.
          </p>
          <input
            type="password"
            placeholder="Confirm Password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            required
            className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs"
          />
          <input
            placeholder="Type DELETE MY ACCOUNT"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            required
            className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Permanently Delete Account
          </button>
        </form>
      </div>
    </div>
  )
}
