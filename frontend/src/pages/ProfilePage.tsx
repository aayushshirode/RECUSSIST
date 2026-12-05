import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  Award,
  BarChart3,
  Calendar,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderOpen,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'
import { workspaceApi } from '../api/workspace'
import { extractApiError } from '../api/client'
import {
  OCCUPATION_OPTIONS,
  PROFESSION_OPTIONS,
  SPECIALIZATIONS_BY_PROFESSION,
} from '../constants/registration'
import { useAuth } from '../context/AuthContext'

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth()
  const p = user?.profile

  const [fullName, setFullName] = useState(user?.full_name || '')
  const [dob, setDob] = useState(p?.date_of_birth || '')
  const [occupation, setOccupation] = useState(p?.occupation || 'Student')
  const [profession, setProfession] = useState(p?.profession || 'Engineering')
  const [specialization, setSpecialization] = useState(p?.specialization || '')
  const [targetRole, setTargetRole] = useState(p?.target_role || '')
  const [location, setLocation] = useState(p?.location || '')
  const [bio, setBio] = useState(p?.bio || '')
  const [linkedinUrl, setLinkedinUrl] = useState(p?.linkedin_url || '')
  const [githubUrl, setGithubUrl] = useState(p?.github_url || '')
  const [portfolioUrl, setPortfolioUrl] = useState(p?.portfolio_url || '')

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [stats, setStats] = useState<{
    total_saved_resumes: number
    total_ats_analyses: number
    latest_ats_score: number | null
  } | null>(null)

  // Security / Password Change state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrPwd, setShowCurrPwd] = useState(false)
  const [showNewPwd, setShowNewPwd] = useState(false)
  const [showConfPwd, setShowConfPwd] = useState(false)

  const [saving, setSaving] = useState(false)
  const [savingPwd, setSavingPwd] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    workspaceApi
      .getDashboardOverview()
      .then((d) =>
        setStats({
          total_saved_resumes: d.total_saved_resumes,
          total_ats_analyses: d.total_ats_analyses,
          latest_ats_score: d.latest_ats_score,
        })
      )
      .catch(() => null)
  }, [])

  useEffect(() => {
    let objUrl: string | null = null
    let cancelled = false
    if (user?.id && user?.profile?.avatar_url) {
      workspaceApi
        .fetchAvatarBlobUrl(user.id)
        .then((u) => {
          if (!cancelled) {
            objUrl = u
            setAvatarUrl(u)
          } else {
            URL.revokeObjectURL(u)
          }
        })
        .catch(() => setAvatarUrl(null))
    }
    return () => {
      cancelled = true
      if (objUrl) URL.revokeObjectURL(objUrl)
    }
  }, [user?.id, user?.profile?.avatar_url])

  const presetSpecs = SPECIALIZATIONS_BY_PROFESSION[profession] || []

  // Calculate live profile completeness percentage from real database fields
  const completionChecks = [
    Boolean(fullName.trim()),
    Boolean(dob),
    Boolean(occupation),
    Boolean(profession),
    Boolean(specialization.trim()),
    Boolean(targetRole.trim()),
    Boolean(location.trim()),
    Boolean(bio.trim()),
    Boolean(linkedinUrl.trim() || githubUrl.trim() || portfolioUrl.trim()),
    Boolean(user?.profile?.avatar_url),
  ]
  const completionPct = Math.round(
    (completionChecks.filter(Boolean).length / completionChecks.length) * 100
  )

  const initials = (user?.full_name || 'R')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('')

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrorMsg('')
    setSuccessMsg('')
    try {
      await workspaceApi.updateProfile({
        full_name: fullName,
        date_of_birth: dob,
        occupation,
        profession,
        specialization,
        target_role: targetRole || null,
        location: location || null,
        bio: bio || null,
        linkedin_url: linkedinUrl || null,
        github_url: githubUrl || null,
        portfolio_url: portfolioUrl || null,
      })
      await refreshUser()
      setSuccessMsg('Profile changes saved to Oracle Database.')
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarUpload = async (files: FileList | null) => {
    if (!files || !files[0]) return
    setUploadingAvatar(true)
    setErrorMsg('')
    setSuccessMsg('')
    try {
      await workspaceApi.uploadAvatar(files[0])
      await refreshUser()
      setSuccessMsg('Profile photo updated successfully.')
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.')
      return
    }
    setSavingPwd(true)
    try {
      await workspaceApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccessMsg('Account password updated securely.')
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSavingPwd(false)
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-display text-2xl font-extrabold">My Profile</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Manage your identity, career specialization, completion progress, and security settings.
        </p>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Hero Profile Identity Card */}
      <div className="rounded-2xl border p-6 shadow-card theme-surface">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user?.full_name || 'Avatar'}
                className="h-20 w-20 rounded-2xl object-cover ring-2 ring-electric-400/30"
              />
            ) : (
              <div
                className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl font-display text-2xl font-extrabold shadow-sm"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {initials}
              </div>
            )}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-extrabold">{user?.full_name}</h2>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  {user?.role}
                </span>
              </div>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                {p?.occupation} &bull; {p?.profession} &bull; {p?.specialization}
              </p>
              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" /> {user?.email}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> {user?.mobile_number}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> Joined{' '}
                  {user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
                  <ShieldCheck className="h-3 w-3" />
                  {user?.is_mobile_verified ? 'Mobile Verified' : 'Mobile Unverified'}
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-surface-alt)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <UserCheck className="h-3 w-3" />
                  2FA {user?.two_factor_enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start md:items-end gap-3">
            <label
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface-alt)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {uploadingAvatar ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              )}
              Change Photo
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                onChange={(e) => handleAvatarUpload(e.target.files)}
                className="hidden"
              />
            </label>

            <div className="w-full md:w-52">
              <div className="flex justify-between text-[11px] font-semibold mb-1">
                <span style={{ color: 'var(--text-muted)' }}>Profile Completion</span>
                <span>{completionPct}%</span>
              </div>
              <div
                className="h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-surface-alt)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${completionPct}%`,
                    backgroundColor: 'var(--accent-primary)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Resume Statistics Strip */}
        <div
          className="mt-6 grid grid-cols-1 gap-3 border-t pt-5 sm:grid-cols-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="flex items-center gap-3 rounded-xl p-3.5"
            style={{ backgroundColor: 'var(--bg-surface-alt)' }}
          >
            <FolderOpen className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                Saved Resumes
              </p>
              <p className="font-display text-lg font-extrabold">
                {stats?.total_saved_resumes ?? 0}
              </p>
            </div>
          </div>
          <div
            className="flex items-center gap-3 rounded-xl p-3.5"
            style={{ backgroundColor: 'var(--bg-surface-alt)' }}
          >
            <BarChart3 className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                ATS Analyses Run
              </p>
              <p className="font-display text-lg font-extrabold">
                {stats?.total_ats_analyses ?? 0}
              </p>
            </div>
          </div>
          <div
            className="flex items-center gap-3 rounded-xl p-3.5"
            style={{ backgroundColor: 'var(--bg-surface-alt)' }}
          >
            <Award className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                Latest ATS Score
              </p>
              <p className="font-display text-lg font-extrabold">
                {stats?.latest_ats_score != null ? `${stats.latest_ats_score}/100` : '—'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Editable Profile Form */}
      <form onSubmit={handleSave} className="rounded-2xl border p-6 shadow-soft theme-surface space-y-5">
        <h2 className="font-display text-lg font-bold">Personal &amp; Career Details</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Full Name
            </label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Date of Birth
            </label>
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              required
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Occupation
            </label>
            <select
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            >
              {OCCUPATION_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Profession
            </label>
            <select
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            >
              {PROFESSION_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Specialization
            </label>
            <input
              list="spec-suggestions"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              required
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            />
            <datalist id="spec-suggestions">
              {presetSpecs.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Target Job Role
            </label>
            <input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g., Full-Stack Python Developer"
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Location
            </label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Pune, India"
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              LinkedIn URL
            </label>
            <input
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="https://linkedin.com/in/..."
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              GitHub URL
            </label>
            <input
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/..."
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Portfolio Website
            </label>
            <input
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="https://..."
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Career Bio
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Brief professional summary about your experience and career goals..."
            className="mt-1.5 w-full rounded-xl border p-3.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-semibold theme-btn-primary disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Profile Changes
        </button>
      </form>

      {/* Account Security & Password Change Card */}
      <form
        onSubmit={handlePasswordChange}
        className="rounded-2xl border p-6 shadow-soft theme-surface space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
          <h2 className="font-display text-lg font-bold">Account Security &amp; Password</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="relative">
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Current Password
            </label>
            <div className="relative mt-1.5">
              <input
                type={showCurrPwd ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowCurrPwd((v) => !v)}
                className="absolute right-3 top-3 text-slate-400"
              >
                {showCurrPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              New Password
            </label>
            <div className="relative mt-1.5">
              <input
                type={showNewPwd ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowNewPwd((v) => !v)}
                className="absolute right-3 top-3 text-slate-400"
              >
                {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Confirm New Password
            </label>
            <div className="relative mt-1.5">
              <input
                type={showConfPwd ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="h-11 w-full rounded-xl border px-3.5 pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowConfPwd((v) => !v)}
                className="absolute right-3 top-3 text-slate-400"
              >
                {showConfPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPwd}
          className="inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold theme-btn-primary disabled:opacity-60"
        >
          {savingPwd ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Update Password
        </button>
      </form>
    </div>
  )
}
