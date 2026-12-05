import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  FilePlus2,
  FileText,
  FolderOpen,
  TrendingUp,
  Upload,
} from 'lucide-react'
import { workspaceApi } from '../api/workspace'
import { extractApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'

export const DashboardPage: React.FC = () => {
  const { user } = useAuth()
  const [data, setData] = useState<Awaited<ReturnType<typeof workspaceApi.getDashboardOverview>> | null>(
    null
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    workspaceApi
      .getDashboardOverview()
      .then(setData)
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-2xl bg-slate-200/70" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-28 rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 h-64 rounded-2xl bg-slate-200/70" />
          <div className="lg:col-span-5 h-64 rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-navy-gradient p-6 text-white shadow-card sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-electric-300">
              RECUSSIST Career Workspace
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
              Welcome back, {user?.full_name?.split(' ')[0]}
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              {user?.profile?.occupation} &bull; {user?.profile?.profession} ({user?.profile?.specialization})
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/ats-checker"
              className="inline-flex items-center gap-2 rounded-xl bg-electric-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-electric-400"
            >
              <Upload className="h-4 w-4" /> Quick Upload Resume
            </Link>
            <Link
              to="/builder"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <FilePlus2 className="h-4 w-4" /> Build New Resume
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* KPI Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Saved Resumes
            </span>
            <FolderOpen className="h-4.5 w-4.5 text-electric-500" />
          </div>
          <p className="mt-3 font-display text-3xl font-extrabold text-navy-900">
            {data?.total_saved_resumes ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Stored in your private Oracle library</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total ATS Analyses
            </span>
            <BarChart3 className="h-4.5 w-4.5 text-navy-700" />
          </div>
          <p className="mt-3 font-display text-3xl font-extrabold text-navy-900">
            {data?.total_ats_analyses ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Deterministic + JD match reports</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Latest ATS Score
            </span>
            <Award className="h-4.5 w-4.5 text-electric-500" />
          </div>
          <p className="mt-3 font-display text-3xl font-extrabold text-navy-900">
            {data?.latest_ats_score != null ? `${data.latest_ats_score}/100` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data?.latest_ats_score != null ? 'Most recent evaluation' : 'Run your first ATS scan'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Average ATS Score
            </span>
            <TrendingUp className="h-4.5 w-4.5 text-emerald-600" />
          </div>
          <p className="mt-3 font-display text-3xl font-extrabold text-navy-900">
            {data?.average_ats_score != null ? `${data.average_ats_score}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across all analyzed versions</p>
        </div>
      </div>

      {/* Main Content Split: Recent Resumes & Score Trend */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-navy-900">
              Recently Modified Resumes
            </h2>
            <Link
              to="/library"
              className="inline-flex items-center gap-1 text-xs font-semibold text-electric-500 hover:text-navy-700"
            >
              Open Library <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!data?.recent_resumes?.length ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <FileText className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-navy-900">No resumes saved yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Upload an existing PDF/DOCX resume or create one from scratch in the builder.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {data.recent_resumes.map((res) => (
                <div key={res.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900">{res.title}</p>
                    <p className="text-xs text-slate-500">
                      {res.category.replace('_', ' ')} &bull; v{res.current_version_no} &bull;{' '}
                      {res.file_type}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {res.latest_ats_score != null && (
                      <span className="rounded-full bg-electric-50 px-2.5 py-1 text-xs font-bold text-navy-700">
                        {res.latest_ats_score}/100
                      </span>
                    )}
                    <Link
                      to={`/builder?resumeId=${res.id}`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                    >
                      Edit
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Score Progression Overview */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <h2 className="font-display text-lg font-bold text-navy-900">ATS Score Progression</h2>
          <p className="text-xs text-slate-500">Recent deterministic ATS scores over time</p>

          {!data?.score_trend?.length ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <BarChart3 className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-xs text-slate-500">
                Run an ATS Resume Check to visualize score trends here.
              </p>
            </div>
          ) : (
            <div className="mt-6 flex items-end gap-3 h-44 border-b border-slate-200 pb-2 px-2">
              {data.score_trend.map((pt, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[11px] font-bold text-navy-900">{Math.round(pt.score)}</span>
                  <div
                    title={`${pt.resume_title}: ${pt.score}/100`}
                    className="w-full max-w-[36px] rounded-t-lg bg-gradient-to-t from-navy-800 to-electric-500 transition-all"
                    style={{ height: `${Math.max(12, pt.score)}%` }}
                  />
                  <span className="text-[10px] text-slate-500 truncate max-w-full">{pt.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Split: Recent Reports & Activity Feed */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-navy-900">Recent Analysis Reports</h2>
            <Link
              to="/reports"
              className="inline-flex items-center gap-1 text-xs font-semibold text-electric-500 hover:text-navy-700"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {!data?.recent_analyses?.length ? (
            <p className="mt-4 text-sm text-slate-500">No ATS reports generated yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.recent_analyses.map((rep) => (
                <Link
                  key={rep.id}
                  to={`/reports?analysisId=${rep.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 transition hover:border-electric-300 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-semibold text-navy-900">{rep.resume_title}</p>
                    <p className="text-xs text-slate-500">
                      {rep.job_title ? `Matched against: ${rep.job_title}` : 'General ATS Check'} &bull;{' '}
                      AI: {rep.ai_status}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-display text-lg font-extrabold text-navy-900">
                      {rep.overall_score}
                    </span>
                    <span className="text-xs text-slate-400">/100</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex items-center gap-2">
            <Activity className="h-4.5 w-4.5 text-electric-500" />
            <h2 className="font-display text-lg font-bold text-navy-900">Resume Activity Overview</h2>
          </div>
          {!data?.recent_activity?.length ? (
            <p className="mt-4 text-sm text-slate-500">No recorded activity yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {data.recent_activity.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-navy-900">
                    {act.action_type.replace(/_/g, ' ')}
                  </span>
                  <span className="text-slate-500">
                    {new Date(act.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
