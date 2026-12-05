import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BarChart3, Loader2, Trash2 } from 'lucide-react'
import { workspaceApi } from '../api/workspace'
import { extractApiError } from '../api/client'
import type { AtsAnalysisReport } from '../types'

export const AnalysisReportsPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const [reports, setReports] = useState<AtsAnalysisReport[]>([])
  const [selected, setSelected] = useState<AtsAnalysisReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReports = async () => {
    setLoading(true)
    try {
      const rId = searchParams.get('resumeId')
      const list = await workspaceApi.listAtsReports(rId ? Number(rId) : undefined)
      setReports(list)
      const targetAnalysisId = Number(searchParams.get('analysisId'))
      if (targetAnalysisId) {
        setSelected(list.find((r) => r.id === targetAnalysisId) || list[0] || null)
      } else {
        setSelected(list[0] || null)
      }
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReports()
  }, [searchParams.toString()])

  const handleDelete = async (id: number) => {
    try {
      await workspaceApi.deleteAtsReport(id)
      const next = reports.filter((r) => r.id !== id)
      setReports(next)
      if (selected?.id === id) setSelected(next[0] || null)
    } catch (err) {
      setError(extractApiError(err))
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-600">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-electric-500" />
        Loading ATS analysis reports...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-navy-900">Analysis Reports</h1>
        <p className="mt-1 text-sm text-slate-600">
          Historical ATS evaluations and job description match breakdowns stored in Oracle Database.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {!reports.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <BarChart3 className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 font-display text-lg font-bold text-navy-900">No Reports Yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Analyze a resume in the ATS Resume Checker to generate your first saved report.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-3">
            {reports.map((rep) => (
              <div
                key={rep.id}
                onClick={() => setSelected(rep)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  selected?.id === rep.id
                    ? 'border-electric-500 bg-electric-50/50 shadow-soft'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-navy-900">{rep.resume_title}</p>
                    <p className="text-xs text-slate-500">
                      v{rep.version_no} &bull; {rep.job_title || 'General ATS Audit'}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {new Date(rep.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="rounded-lg bg-navy-900 px-2.5 py-1 text-xs font-extrabold text-white">
                      {rep.overall_score}/100
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDelete(rep.id)
                      }}
                      title="Delete report"
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-8">
            {selected && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-navy-900">
                      {selected.resume_title} (v{selected.version_no})
                    </h2>
                    <p className="text-xs text-slate-500">
                      {selected.job_title
                        ? `Job Match: ${selected.job_title} (${selected.job_match_percentage ?? 0}%)`
                        : 'General ATS Readiness Evaluation'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-navy-900 px-4 py-2 text-center text-white">
                    <span className="font-display text-2xl font-extrabold">
                      {selected.overall_score}
                    </span>
                    <span className="text-xs text-slate-300">/100</span>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {selected.categories.map((c) => (
                    <div key={c.category_key} className="rounded-xl border border-slate-200 p-3.5">
                      <div className="flex justify-between text-xs font-bold text-navy-900">
                        <span>{c.category_name}</span>
                        <span>
                          {c.earned_score}/{c.max_score}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                        <div
                          className="h-1.5 rounded-full bg-electric-500"
                          style={{ width: `${Math.min(100, c.percentage)}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-600">{c.findings_summary}</p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase text-emerald-700">Matched Keywords</h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selected.matched_keywords.map((k) => (
                        <span
                          key={k}
                          className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] text-emerald-800"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xs font-bold uppercase text-amber-700">Missing Keywords</h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selected.missing_keywords.map((k) => (
                        <span
                          key={k}
                          className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-900"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase text-navy-900">Recommendations</h3>
                  <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-700">
                    {selected.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>

                <p className="rounded-lg bg-slate-50 p-3 text-[11px] text-slate-500">
                  {selected.disclaimer_text}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
