import React, { useState } from 'react'
import { AlertCircle, Camera, CheckCircle2, Loader2, Save } from 'lucide-react'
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

  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const presetSpecs = SPECIALIZATIONS_BY_PROFESSION[profession] || []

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
      setSuccessMsg('Profile updated in Oracle Database.')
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

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-navy-900">My Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your verified identity, academic/professional specialization, and career links.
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

      {/* Avatar & Verified Badges */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <div>
          <p className="font-display text-lg font-bold text-navy-900">{user?.full_name}</p>
          <p className="text-xs text-slate-500">
            {user?.email} &bull; {user?.mobile_number}{' '}
            {user?.is_mobile_verified && (
              <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                Mobile Verified
              </span>
            )}
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50">
          {uploadingAvatar ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Camera className="h-4 w-4 text-electric-500" />
          )}
          Upload Profile Photo
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp"
            onChange={(e) => handleAvatarUpload(e.target.files)}
            className="hidden"
          />
        </label>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Date of Birth</label>
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Occupation</label>
            <select
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
            >
              {OCCUPATION_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Profession</label>
            <select
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
            >
              {PROFESSION_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Specialization</label>
            <input
              list="spec-suggestions"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
            <datalist id="spec-suggestions">
              {presetSpecs.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Target Job Role</label>
            <input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g., Full-Stack Python Developer"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Location</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Pune, India"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">LinkedIn URL</label>
            <input
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">GitHub URL</label>
            <input
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Portfolio Website</label>
            <input
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Career Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Profile Changes
        </button>
      </form>
    </div>
  )
}
