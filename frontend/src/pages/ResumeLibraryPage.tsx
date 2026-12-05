import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Archive,
  BarChart3,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FolderOpen,
  GitCompare,
  History,
  Loader2,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { workspaceApi } from '../api/workspace'
import { extractApiError } from '../api/client'
import type { ResumeSummary, ResumeVersionInfo } from '../types'

const TABS = [
  { key: 'ALL_ACTIVE', label: 'All Active' },
  { key: 'ORIGINAL_UPLOAD', label: 'Original Uploaded' },
  { key: 'CREATED_NEW', label: 'Newly Created' },
  { key: 'UPDATED_RESUME', label: 'Updated Resumes' },
  { key: 'ARCHIVED', label: 'Archived' },
  { key: 'TRASH', label: 'Recycle Bin' },
]

export const ResumeLibraryPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('ALL_ACTIVE')
  const [search, setSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [items, setItems] = useState<ResumeSummary[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [trashCount, setTrashCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Rename state
  const [renameTarget, setRenameTarget] = useState<{ id: number; title: string } | null>(null)

  // Preview Modal state
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string; fileType: string } | null>(
    null
  )

  // Version Drawer / Comparison Modal
  const [versionModal, setVersionModal] = useState<{
    resume: ResumeSummary
    versions: ResumeVersionInfo[]
    verA: number
    verB: number
    diffData?: any
  } | null>(null)

  const loadLibrary = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const isTrash = activeTab === 'TRASH'
      const res = await workspaceApi.listLibraryResumes({
        search: search || undefined,
        category: isTrash ? undefined : activeTab,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        include_deleted: isTrash,
      })
      setItems(res.items)
      setCounts(res.counts_by_category || {})
      setTrashCount(res.trash_count || 0)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLibrary()
  }, [activeTab])

  const handleDownload = async (resume: ResumeSummary, versionNo?: number) => {
    try {
      const { blob, filename } = await workspaceApi.fetchResumeBlob(resume.id, versionNo, false)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  const handlePreview = async (resume: ResumeSummary, versionNo?: number) => {
    try {
      const { blob } = await workspaceApi.fetchResumeBlob(resume.id, versionNo, true)
      const url = URL.createObjectURL(blob)
      setPreviewDoc({ title: resume.title, url, fileType: resume.file_type })
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  const closePreview = () => {
    if (previewDoc?.url) URL.revokeObjectURL(previewDoc.url)
    setPreviewDoc(null)
  }

  const openVersions = async (resume: ResumeSummary) => {
    try {
      const detail = await workspaceApi.getResumeDetail(resume.id)
      const vers = detail.versions
      const verA = vers.length > 1 ? vers[1].version_no : vers[0]?.version_no || 1
      const verB = vers[0]?.version_no || 1
      setVersionModal({ resume, versions: vers, verA, verB })
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  const handleCompare = async () => {
    if (!versionModal) return
    try {
      const diff = await workspaceApi.compareVersions(
        versionModal.resume.id,
        versionModal.verA,
        versionModal.verB
      )
      setVersionModal((prev) => (prev ? { ...prev, diffData: diff } : null))
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  const handleRestoreVersion = async (resumeId: number, versionNo: number) => {
    try {
      const updated = await workspaceApi.restoreVersion(resumeId, versionNo)
      setSuccessMsg(`Restored version v${versionNo} into new version v${updated.current_version_no}.`)
      setVersionModal(null)
      loadLibrary()
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!renameTarget) return
    try {
      await workspaceApi.renameResume(renameTarget.id, renameTarget.title)
      setRenameTarget(null)
      setSuccessMsg('Resume renamed successfully.')
      loadLibrary()
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy-900">My Resume Library</h1>
          <p className="text-sm text-slate-600">
            Centralized Oracle-backed document vault with version history, comparison, and restore.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/ats-checker"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
          >
            Upload Resume
          </Link>
          <Link
            to="/builder"
            className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
          >
            Create New Resume
          </Link>
        </div>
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

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {TABS.map((t) => {
          const badge = t.key === 'TRASH' ? trashCount : counts[t.key] ?? 0
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === t.key
                  ? 'bg-navy-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  activeTab === t.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {badge}
              </span>
            </button>
          )
        })}
      </div>

      {/* Search & Date Filter Bar */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[11px] font-semibold text-slate-600">Search by Name</label>
          <div className="relative mt-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search resume title or filename..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600">From Date</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600">To Date</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>
        <button
          onClick={loadLibrary}
          className="rounded-lg bg-electric-500 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700"
        >
          Apply Filters
        </button>
      </div>

      {/* Resumes List */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-electric-500" />
          Loading documents...
        </div>
      ) : !items.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <FolderOpen className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 font-display text-base font-bold text-navy-900">
            No documents in this view
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-base font-bold text-navy-900">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.category.replace('_', ' ')} &bull; {item.file_type} &bull; v
                      {item.current_version_no} &bull; {(item.file_size_bytes / 1024).toFixed(1)} KB
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Updated {new Date(item.updated_at).toLocaleString()}
                    </p>
                  </div>
                  {item.latest_ats_score != null && (
                    <span className="rounded-xl bg-navy-900 px-2.5 py-1 text-xs font-extrabold text-white shrink-0">
                      ATS {item.latest_ats_score}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {!item.is_deleted ? (
                  <>
                    {item.file_type === 'PDF' && (
                      <button
                        onClick={() => handlePreview(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> Preview
                      </button>
                    )}
                    <button
                      onClick={() => handleDownload(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </button>
                    <Link
                      to={`/builder?resumeId=${item.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-electric-500 hover:bg-electric-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </Link>
                    <button
                      onClick={() => openVersions(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <History className="h-3.5 w-3.5" /> Versions
                    </button>
                    <Link
                      to={`/reports?resumeId=${item.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <BarChart3 className="h-3.5 w-3.5" /> Reports
                    </Link>
                    <button
                      onClick={() => setRenameTarget({ id: item.id, title: item.title })}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Rename
                    </button>
                    <button
                      onClick={async () => {
                        setErrorMsg('')
                        try {
                          if (item.status === 'ARCHIVED') {
                            await workspaceApi.unarchiveResume(item.id)
                            setSuccessMsg(`Restored "${item.title}" to active resumes.`)
                          } else {
                            await workspaceApi.archiveResume(item.id)
                            setSuccessMsg(`Archived "${item.title}".`)
                          }
                          loadLibrary()
                        } catch (err) {
                          setErrorMsg(extractApiError(err))
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      {item.status === 'ARCHIVED' ? 'Unarchive' : 'Archive'}
                    </button>
                    <button
                      onClick={async () => {
                        setErrorMsg('')
                        try {
                          await workspaceApi.softDeleteResume(item.id)
                          setSuccessMsg(`Moved "${item.title}" to Recycle Bin.`)
                          loadLibrary()
                        } catch (err) {
                          setErrorMsg(extractApiError(err))
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Trash
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={async () => {
                        setErrorMsg('')
                        try {
                          await workspaceApi.restoreDeletedResume(item.id)
                          setSuccessMsg(`Restored "${item.title}" from Recycle Bin.`)
                          loadLibrary()
                        } catch (err) {
                          setErrorMsg(extractApiError(err))
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restore Document
                    </button>
                    <button
                      onClick={async () => {
                        setErrorMsg('')
                        try {
                          await workspaceApi.permanentlyDeleteResume(item.id)
                          setSuccessMsg(`Permanently deleted "${item.title}".`)
                          loadLibrary()
                        } catch (err) {
                          setErrorMsg(extractApiError(err))
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete Permanently
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-navy-900">Rename Resume</h2>
            <input
              value={renameTarget.title}
              onChange={(e) => setRenameTarget({ ...renameTarget, title: e.target.value })}
              required
              minLength={2}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Preview PDF Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 p-4">
          <div className="flex h-[88vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <h2 className="font-display text-base font-bold text-navy-900">
                Preview: {previewDoc.title}
              </h2>
              <button
                onClick={closePreview}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <iframe title={previewDoc.title} src={previewDoc.url} className="flex-1 w-full" />
          </div>
        </div>
      )}

      {/* Version History & Diff Modal */}
      {versionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4">
          <div className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Version History — {versionModal.resume.title}
                </h2>
                <p className="text-xs text-slate-500">
                  Every update preserves an immutable snapshot. Compare or restore any revision.
                </p>
              </div>
              <button
                onClick={() => setVersionModal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {versionModal.versions.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                >
                  <div>
                    <p className="text-sm font-bold text-navy-900">
                      Version v{v.version_no}{' '}
                      {v.version_no === versionModal.resume.current_version_no && (
                        <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Current
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      {v.change_summary || 'Snapshot'} &bull;{' '}
                      {new Date(v.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleDownload(versionModal.resume, v.version_no)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-navy-900"
                    >
                      Download v{v.version_no}
                    </button>
                    {v.version_no !== versionModal.resume.current_version_no && (
                      <button
                        onClick={() => handleRestoreVersion(versionModal.resume.id, v.version_no)}
                        className="rounded-lg bg-electric-500 px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        Restore as Latest
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {versionModal.versions.length >= 2 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <GitCompare className="h-4 w-4 text-electric-500" />
                  <span className="text-xs font-bold text-navy-900">Compare Two Versions:</span>
                  <select
                    value={versionModal.verA}
                    onChange={(e) =>
                      setVersionModal((p) => (p ? { ...p, verA: Number(e.target.value) } : null))
                    }
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  >
                    {versionModal.versions.map((v) => (
                      <option key={v.id} value={v.version_no}>
                        v{v.version_no}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-slate-500">vs</span>
                  <select
                    value={versionModal.verB}
                    onChange={(e) =>
                      setVersionModal((p) => (p ? { ...p, verB: Number(e.target.value) } : null))
                    }
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  >
                    {versionModal.versions.map((v) => (
                      <option key={v.id} value={v.version_no}>
                        v{v.version_no}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleCompare}
                    className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Compare
                  </button>
                </div>

                {versionModal.diffData && (
                  <div className="space-y-2 pt-2">
                    {versionModal.diffData.diffs.map((d: any) => (
                      <div key={d.section_type} className="rounded-lg bg-white border border-slate-200 p-3 text-xs">
                        <div className="flex items-center justify-between font-bold text-navy-900">
                          <span>{d.section_title}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] ${
                              d.status === 'UNCHANGED'
                                ? 'bg-slate-100 text-slate-600'
                                : d.status === 'MODIFIED'
                                ? 'bg-amber-100 text-amber-800'
                                : d.status === 'ADDED'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {d.status}
                          </span>
                        </div>
                        {d.status !== 'UNCHANGED' && (
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            <div className="rounded bg-slate-50 p-2 text-[11px] text-slate-600 whitespace-pre-line">
                              <p className="font-bold text-slate-700 mb-1">v{versionModal.diffData.version_a}</p>
                              {d.version_a_text || '(empty)'}
                            </div>
                            <div className="rounded bg-electric-50/40 p-2 text-[11px] text-slate-700 whitespace-pre-line">
                              <p className="font-bold text-navy-900 mb-1">v{versionModal.diffData.version_b}</p>
                              {d.version_b_text || '(empty)'}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
