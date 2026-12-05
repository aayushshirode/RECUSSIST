import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Edit3,
  Loader2,
  MessageSquare,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react'
import { workspaceApi } from '../api/workspace'
import { extractApiError } from '../api/client'
import { OCCUPATION_OPTIONS, PROFESSION_OPTIONS } from '../constants/registration'

export const AdminConsolePage: React.FC = () => {
  const [tab, setTab] = useState<'users' | 'tickets' | 'reviews'>('users')
  const [overview, setOverview] = useState<any>(null)
  const [users, setUsers] = useState<any[]>([])
  const [tickets, setTickets] = useState<any[]>([])
  const [reviews, setReviews] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Edit User Modal
  const [editUser, setEditUser] = useState<{
    id: number
    full_name: string
    occupation: string
    profession: string
    specialization: string
  } | null>(null)

  // Suspend Modal
  const [suspendTarget, setSuspendTarget] = useState<{ id: number; name: string; reason: string } | null>(
    null
  )

  const loadAdminData = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const [ov, usr, tkt, rev] = await Promise.all([
        workspaceApi.adminGetOverview(),
        workspaceApi.adminListUsers(search || undefined, statusFilter || undefined),
        workspaceApi.adminListTickets(),
        workspaceApi.adminListReviews(),
      ])
      setOverview(ov)
      setUsers(usr)
      setTickets(tkt)
      setReviews(rev)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAdminData()
  }, [statusFilter])

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editUser) return
    setErrorMsg('')
    try {
      await workspaceApi.adminEditUser(editUser.id, {
        full_name: editUser.full_name,
        occupation: editUser.occupation,
        profession: editUser.profession,
        specialization: editUser.specialization,
      })
      setEditUser(null)
      setSuccessMsg('Customer metadata updated.')
      loadAdminData()
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  const handleSuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!suspendTarget) return
    setErrorMsg('')
    try {
      await workspaceApi.adminSuspendUser(suspendTarget.id, suspendTarget.reason)
      setSuspendTarget(null)
      setSuccessMsg('Customer account suspended and active sessions revoked.')
      loadAdminData()
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <ShieldAlert className="h-3.5 w-3.5" /> Administrator Metadata Console
          </div>
          <h1 className="mt-2 font-display text-2xl font-extrabold">
            Platform &amp; Customer Administration
          </h1>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Privacy Guard Enforced: Administrators manage account metadata, support inquiries, and
            feedback only — private resume files, extracted text, and ATS reports remain strictly
            inaccessible.
          </p>
        </div>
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

      {/* Aggregate Stats Cards */}
      {overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Registered Accounts', val: overview.total_users, sub: `${overview.active_users} active • ${overview.suspended_users} suspended`, icon: Users },
            { label: 'Total Saved Resumes', val: overview.total_resumes_count, sub: 'Aggregate count only (contents private)', icon: BarChart3 },
            { label: 'Open Support Tickets', val: overview.open_support_tickets, sub: `${overview.total_support_tickets} total tickets`, icon: MessageSquare },
            { label: 'Platform Rating', val: overview.total_reviews ? `${overview.average_rating}/5` : '—', sub: `${overview.total_reviews} submitted reviews`, icon: Star },
          ].map((card) => (
            <div key={card.label} className="rounded-2xl border p-5 shadow-soft theme-surface">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {card.label}
                </span>
                <card.icon className="h-4.5 w-4.5" style={{ color: 'var(--accent-primary)' }} />
              </div>
              <p className="mt-2 font-display text-2xl font-extrabold">{card.val}</p>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                {card.sub}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        {[
          { id: 'users', label: `Customer Accounts (${users.length})` },
          { id: 'tickets', label: `Support Inquiries (${tickets.length})` },
          { id: 'reviews', label: `Feedback & Ratings (${reviews.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className="rounded-xl px-4 py-2 text-xs font-semibold transition"
            style={{
              backgroundColor: tab === t.id ? 'var(--accent-primary)' : 'var(--bg-surface)',
              color: tab === t.id ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--accent-primary)' }} />
        </div>
      ) : (
        <>
          {tab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3 rounded-2xl border p-4 theme-surface">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search customer name, email, or mobile..."
                    className="h-10 w-full rounded-xl border pl-9 pr-3 text-xs"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 rounded-xl border px-3 text-xs"
                >
                  <option value="">All Statuses</option>
                  <option value="active">Active Only</option>
                  <option value="suspended">Suspended Only</option>
                </select>
                <button
                  onClick={loadAdminData}
                  className="h-10 rounded-xl px-4 text-xs font-semibold theme-btn-primary"
                >
                  Search
                </button>
              </div>

              <div className="overflow-x-auto rounded-2xl border theme-surface shadow-soft">
                <table className="w-full text-left text-xs">
                  <thead
                    className="border-b uppercase"
                    style={{
                      backgroundColor: 'var(--bg-surface-alt)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <tr>
                      <th className="px-4 py-3">Account</th>
                      <th className="px-4 py-3">Profile Metadata</th>
                      <th className="px-4 py-3">Counts</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {users.map((u) => {
                      const suspended = Boolean(u.suspended_at) || !u.is_active
                      return (
                        <tr key={u.id}>
                          <td className="px-4 py-3.5">
                            <p className="font-bold">{u.full_name}</p>
                            <p style={{ color: 'var(--text-secondary)' }}>{u.email}</p>
                            <p style={{ color: 'var(--text-muted)' }}>{u.mobile_number}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p>{u.occupation || '—'} &bull; {u.profession || '—'}</p>
                            <p style={{ color: 'var(--text-muted)' }}>{u.specialization || '—'}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p>{u.resume_count} resumes</p>
                            <p style={{ color: 'var(--text-muted)' }}>{u.analysis_count} analyses</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                u.role === 'ADMIN'
                                  ? 'bg-blue-500/15 text-blue-500'
                                  : suspended
                                  ? 'bg-red-500/15 text-red-500'
                                  : 'bg-emerald-500/15 text-emerald-500'
                              }`}
                            >
                              {u.role === 'ADMIN' ? 'ADMIN' : suspended ? 'SUSPENDED' : 'ACTIVE'}
                            </span>
                            {u.suspended_reason && (
                              <p className="mt-1 text-[10px] text-red-500 max-w-[160px] truncate">
                                {u.suspended_reason}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                onClick={() =>
                                  setEditUser({
                                    id: u.id,
                                    full_name: u.full_name,
                                    occupation: u.occupation || 'Student',
                                    profession: u.profession || 'Engineering',
                                    specialization: u.specialization || '',
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                                style={{ borderColor: 'var(--border-subtle)' }}
                              >
                                <Edit3 className="h-3 w-3" /> Edit
                              </button>

                              {u.role !== 'ADMIN' && (
                                <>
                                  {suspended ? (
                                    <button
                                      onClick={async () => {
                                        await workspaceApi.adminReactivateUser(u.id)
                                        loadAdminData()
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                                    >
                                      <UserCheck className="h-3 w-3" /> Reactivate
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() =>
                                        setSuspendTarget({
                                          id: u.id,
                                          name: u.full_name,
                                          reason: 'Administrative review',
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                                    >
                                      <UserX className="h-3 w-3" /> Suspend
                                    </button>
                                  )}

                                  <button
                                    onClick={async () => {
                                      if (!window.confirm(`Permanently remove account ${u.email}?`)) return
                                      await workspaceApi.adminDeleteUser(u.id)
                                      loadAdminData()
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                                  >
                                    <Trash2 className="h-3 w-3" /> Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'tickets' && (
            <div className="space-y-3">
              {!tickets.length ? (
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  No support inquiries submitted yet.
                </p>
              ) : (
                tickets.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border p-5 theme-surface shadow-soft space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm">{t.subject}</p>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          From {t.user_name} ({t.user_email}) &bull;{' '}
                          {new Date(t.created_at).toLocaleString()}
                        </p>
                      </div>
                      <select
                        value={t.status}
                        onChange={async (e) => {
                          await workspaceApi.adminUpdateTicket(t.id, e.target.value, t.admin_notes || '')
                          loadAdminData()
                        }}
                        className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_REVIEW">IN_REVIEW</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>
                    </div>
                    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                      {t.message}
                    </p>
                    <div className="flex gap-2">
                      <input
                        defaultValue={t.admin_notes || ''}
                        placeholder="Add response / administrative note..."
                        id={`note-${t.id}`}
                        className="h-9 flex-1 rounded-lg border px-3 text-xs"
                      />
                      <button
                        onClick={async () => {
                          const el = document.getElementById(`note-${t.id}`) as HTMLInputElement
                          await workspaceApi.adminUpdateTicket(t.id, t.status, el?.value || '')
                          setSuccessMsg('Support ticket note saved.')
                          loadAdminData()
                        }}
                        className="rounded-lg px-3 py-1.5 text-xs font-semibold theme-btn-primary"
                      >
                        Save Note
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'reviews' && (
            <div className="space-y-3">
              {!reviews.length ? (
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  No feedback ratings submitted yet.
                </p>
              ) : (
                reviews.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 theme-surface shadow-soft"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{r.user_name}</span>
                        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          ({r.user_email})
                        </span>
                        <div className="flex gap-0.5">
                          {Array.from({ length: 5 }, (_, i) => (
                            <Star
                              key={i}
                              className={`h-3.5 w-3.5 ${
                                i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      {r.review_text && (
                        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                          {r.review_text}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={async () => {
                        await workspaceApi.adminModerateReview(r.id, !r.is_approved)
                        loadAdminData()
                      }}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                        r.is_approved
                          ? 'bg-emerald-600 text-white'
                          : 'border text-amber-500 border-amber-500'
                      }`}
                    >
                      {r.is_approved ? 'Approved (Click to Hide)' : 'Hidden (Click to Approve)'}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Edit Metadata Modal */}
      {editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveEditUser}
            className="w-full max-w-md rounded-2xl border p-6 shadow-xl theme-surface space-y-4"
          >
            <h2 className="font-display text-lg font-bold">Edit Permitted Account Metadata</h2>
            <div>
              <label className="block text-xs font-semibold">Full Name</label>
              <input
                value={editUser.full_name}
                onChange={(e) => setEditUser({ ...editUser, full_name: e.target.value })}
                required
                className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold">Occupation</label>
              <select
                value={editUser.occupation}
                onChange={(e) => setEditUser({ ...editUser, occupation: e.target.value })}
                className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
              >
                {OCCUPATION_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold">Profession</label>
              <select
                value={editUser.profession}
                onChange={(e) => setEditUser({ ...editUser, profession: e.target.value })}
                className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
              >
                {PROFESSION_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold">Specialization</label>
              <input
                value={editUser.specialization}
                onChange={(e) => setEditUser({ ...editUser, specialization: e.target.value })}
                required
                className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="rounded-lg border px-4 py-2 text-xs font-semibold"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg px-4 py-2 text-xs font-semibold theme-btn-primary"
              >
                Save Metadata
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Suspend Confirmation Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSuspendSubmit}
            className="w-full max-w-md rounded-2xl border p-6 shadow-xl theme-surface space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-amber-500">
              Suspend Account: {suspendTarget.name}
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Suspending revokes all active sessions and prevents login until reactivated.
            </p>
            <input
              value={suspendTarget.reason}
              onChange={(e) => setSuspendTarget({ ...suspendTarget, reason: e.target.value })}
              required
              minLength={4}
              placeholder="Reason for suspension"
              className="h-10 w-full rounded-lg border px-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="rounded-lg border px-4 py-2 text-xs font-semibold"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Confirm Suspend
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
