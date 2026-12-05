import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  FileUp,
  Info,
  Loader2,
  Save,
  Sparkles,
  Target,
} from 'lucide-react'
import { workspaceApi } from '../api/workspace'
import { extractApiError } from '../api/client'
import type { AtsAnalysisReport, ResumeDetail, ResumeSectionPayload, ResumeSummary } from '../types'

export const AtsCheckerPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const [resumes, setResumes] = useState<ResumeSummary[]>([])
  const [selectedResumeId, setSelectedResumeId] = useState<number | ''>('')
  const [activeResumeDetail, setActiveResumeDetail] = useState<ResumeDetail | null>(null)
  const [editedSections, setEditedSections] = useState<ResumeSectionPayload[]>([])

  // Upload state
  const [dragActive, setDragActive] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadTitle, setUploadTitle] = useState('')
  const [duplicateInfo, setDuplicateInfo] = useState<{ file: File; existingId: number; existingTitle: string } | null>(null)

  // JD Matcher state
  const [jobTitle, setJobTitle] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [includeAi, setIncludeAi] = useState(true)

  // Analysis output
  const [analyzing, setAnalyzing] = useState(false)
  const [savingReview, setSavingReview] = useState(false)
  const [report, setReport] = useState<AtsAnalysisReport | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const loadResumes = async () => {
    try {
      const lib = await workspaceApi.listLibraryResumes({ category: 'ALL_ACTIVE' })
      setResumes(lib.items)
      const qId = Number(searchParams.get('resumeId'))
      if (qId && lib.items.some((r: ResumeSummary) => r.id === qId)) {
        setSelectedResumeId(qId)
      } else if (!selectedResumeId && lib.items.length > 0) {
        setSelectedResumeId(lib.items[0].id)
      }
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  useEffect(() => {
    loadResumes()
  }, [])

  useEffect(() => {
    if (!selectedResumeId) {
      setActiveResumeDetail(null)
      setEditedSections([])
      return
    }
    workspaceApi
      .getResumeDetail(Number(selectedResumeId))
      .then((detail) => {
        setActiveResumeDetail(detail)
        setEditedSections(detail.sections)
      })
      .catch((err) => setErrorMsg(extractApiError(err)))
  }, [selectedResumeId])

  const processUpload = async (file: File, allowDuplicate = false) => {
    setErrorMsg('')
    setSuccessMsg('')
    setDuplicateInfo(null)
    setUploading(true)
    setUploadProgress(0)
    try {
      const uploaded = await workspaceApi.uploadResume(
        file,
        uploadTitle.trim() || undefined,
        allowDuplicate,
        setUploadProgress
      )
      setSuccessMsg(`Uploaded & extracted "${uploaded.title}" successfully.`)
      setUploadTitle('')
      await loadResumes()
      setSelectedResumeId(uploaded.id)
      setActiveResumeDetail(uploaded)
      setEditedSections(uploaded.sections)
    } catch (err: any) {
      const code = err?.response?.data?.error?.code
      const details = err?.response?.data?.error?.details
      if (code === 'DUPLICATE_RESUME' && details?.existing_resume_id) {
        setDuplicateInfo({
          file,
          existingId: details.existing_resume_id,
          existingTitle: details.existing_title,
        })
      } else {
        setErrorMsg(extractApiError(err))
      }
    } finally {
      setUploading(false)
    }
  }

  const handleFileInput = (files: FileList | null) => {
    if (!files || files.length === 0) return
    processUpload(files[0], false)
  }

  const handleSaveExtractedCorrections = async () => {
    if (!activeResumeDetail) return
    setSavingReview(true)
    setErrorMsg('')
    setSuccessMsg('')
    try {
      const updated = await workspaceApi.updateExtractedSections(
        activeResumeDetail.id,
        editedSections,
        'User reviewed and corrected extracted sections'
      )
      setActiveResumeDetail(updated)
      setEditedSections(updated.sections)
      setSuccessMsg(`Saved corrections as version v${updated.current_version_no} (original v1 preserved).`)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSavingReview(false)
    }
  }

  const handleRunAnalysis = async () => {
    if (!selectedResumeId) {
      setErrorMsg('Please upload or select a resume first.')
      return
    }
    setErrorMsg('')
    setSuccessMsg('')
    setAnalyzing(true)
    try {
      const res = await workspaceApi.runAtsAnalysis({
        resume_id: Number(selectedResumeId),
        job_title: jobTitle.trim() || undefined,
        company_name: companyName.trim() || undefined,
        job_description_text: jobDescription.trim() || undefined,
        include_ai_feedback: includeAi,
      })
      setReport(res)
      setSuccessMsg('ATS analysis completed and saved to your Analysis Reports.')
      await loadResumes()
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setAnalyzing(false)
    }
  }

  const updatePersonalField = (key: string, val: string) => {
    setEditedSections((prev) =>
      prev.map((sec) =>
        sec.section_type === 'PERSONAL_INFO'
          ? { ...sec, structured_data: { ...sec.structured_data, [key]: val } }
          : sec
      )
    )
  }

  const personalData =
    editedSections.find((s) => s.section_type === 'PERSONAL_INFO')?.structured_data || {}
  const summarySec = editedSections.find((s) => s.section_type === 'SUMMARY')
  const techSkillsSec = editedSections.find((s) => s.section_type === 'TECHNICAL_SKILLS')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-navy-900">
          ATS Resume Checker & Job Description Matcher
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload a PDF/DOCX resume, review extracted sections, match against a target job
          description, and receive deterministic 100-point scoring + AI feedback.
        </p>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {duplicateInfo && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-bold">Duplicate Resume Detected</p>
          <p className="mt-1">
            This exact file already exists in your library as{' '}
            <span className="font-semibold">&quot;{duplicateInfo.existingTitle}&quot;</span>.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => {
                setSelectedResumeId(duplicateInfo.existingId)
                setDuplicateInfo(null)
              }}
              className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Use Existing Resume
            </button>
            <button
              onClick={() => processUpload(duplicateInfo.file, true)}
              className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900"
            >
              Upload Anyway as Separate Document
            </button>
          </div>
        </div>
      )}

      {/* Upload + Resume Selection + JD Matcher */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Upload & Select */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
            <h2 className="font-display text-base font-bold text-navy-900">
              1. Upload New Resume (PDF or DOCX, Max 5 MB)
            </h2>
            <input
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="Optional custom document title (e.g., Backend Engineer CV)"
              className="mt-3 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-electric-500 focus:outline-none"
            />
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragActive(true)
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragActive(false)
                handleFileInput(e.dataTransfer.files)
              }}
              className={`mt-3 rounded-xl border-2 border-dashed p-6 text-center transition ${
                dragActive ? 'border-electric-500 bg-electric-50' : 'border-slate-300 bg-slate-50'
              }`}
            >
              <FileUp className="mx-auto h-8 w-8 text-electric-500" />
              <p className="mt-2 text-sm font-semibold text-navy-900">
                Drag and drop your PDF or DOCX here
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Validated using file signatures and structural inspection
              </p>
              <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800">
                Browse Resume File
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => handleFileInput(e.target.files)}
                  className="hidden"
                />
              </label>

              {uploading && (
                <div className="mt-4">
                  <div className="h-2 w-full rounded-full bg-slate-200">
                    <div
                      className="h-2 rounded-full bg-electric-500 transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">Uploading & parsing... {uploadProgress}%</p>
                </div>
              )}
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <label className="block text-xs font-semibold text-slate-700">
                Or Select a Saved Resume from Your Library
              </label>
              <select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value ? Number(e.target.value) : '')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-electric-500 focus:outline-none"
              >
                <option value="">-- Choose a resume --</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} (v{r.current_version_no} • {r.file_type})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Review Extracted Details */}
          {activeResumeDetail && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-navy-900">
                    Review & Correct Extracted Information
                  </h2>
                  <p className="text-xs text-slate-500">
                    Saving corrections creates a new version (v{activeResumeDetail.current_version_no + 1})
                  </p>
                </div>
                <button
                  onClick={handleSaveExtractedCorrections}
                  disabled={savingReview}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
                >
                  {savingReview ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save Corrections
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Extracted Full Name</label>
                  <input
                    value={personalData.full_name || ''}
                    onChange={(e) => updatePersonalField('full_name', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Extracted Email</label>
                  <input
                    value={personalData.email || ''}
                    onChange={(e) => updatePersonalField('email', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Extracted Phone</label>
                  <input
                    value={personalData.phone || ''}
                    onChange={(e) => updatePersonalField('phone', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">LinkedIn / GitHub</label>
                  <input
                    value={personalData.linkedin || personalData.github || ''}
                    onChange={(e) => updatePersonalField('linkedin', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              {summarySec && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">Extracted Summary</label>
                  <textarea
                    rows={2}
                    value={summarySec.structured_data?.text || ''}
                    onChange={(e) =>
                      setEditedSections((prev) =>
                        prev.map((s) =>
                          s.section_type === 'SUMMARY'
                            ? { ...s, structured_data: { text: e.target.value }, plain_text: e.target.value }
                            : s
                        )
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              )}

              {techSkillsSec && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Extracted Technical Skills (comma-separated)
                  </label>
                  <input
                    value={(techSkillsSec.structured_data?.items || []).join(', ')}
                    onChange={(e) => {
                      const arr = e.target.value.split(',').map((t) => t.trim()).filter(Boolean)
                      setEditedSections((prev) =>
                        prev.map((s) =>
                          s.section_type === 'TECHNICAL_SKILLS'
                            ? { ...s, structured_data: { items: arr }, plain_text: arr.join(', ') }
                            : s
                        )
                      )
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1">
                {editedSections.map((s) => (
                  <span
                    key={s.section_type}
                    className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700"
                  >
                    {s.section_title}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Job Description Matcher & Run ATS Scan */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft space-y-4">
            <div className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-electric-500" />
              <h2 className="font-display text-base font-bold text-navy-900">
                2. Job Description Matcher (Optional but Recommended)
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Target Job Title</label>
                <input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g., Python Backend Developer"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Company Name</label>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Paste Full Job Description
              </label>
              <textarea
                rows={7}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste required skills, preferred qualifications, responsibilities..."
                className="mt-1 w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-100"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={includeAi}
                onChange={(e) => setIncludeAi(e.target.checked)}
                className="rounded border-slate-300 text-electric-500 focus:ring-electric-500"
              />
              Include AI qualitative critique via OpenRouter (when configured on server; PII redacted)
            </label>

            <button
              onClick={handleRunAnalysis}
              disabled={analyzing || !selectedResumeId}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-electric-500 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-700 disabled:opacity-60"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Running Deterministic ATS Engine...
                </>
              ) : (
                <>
                  <Target className="h-4 w-4" /> Run ATS Analysis & Save Report
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Analysis Result View */}
      {report && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card space-y-6">
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-electric-500">
                ATS Compatibility Assessment
              </span>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-navy-900">
                {report.resume_title} (v{report.version_no})
              </h2>
              {report.job_title && (
                <p className="text-sm text-slate-600">
                  Target Role: <span className="font-semibold text-navy-900">{report.job_title}</span>
                  {report.company_name ? ` at ${report.company_name}` : ''}
                </p>
              )}
            </div>
            <div className="flex items-center gap-4">
              {report.job_match_percentage != null && (
                <div className="rounded-2xl border border-electric-200 bg-electric-50 px-4 py-3 text-center">
                  <p className="text-[11px] font-semibold text-navy-700">JD Match</p>
                  <p className="font-display text-2xl font-extrabold text-electric-500">
                    {report.job_match_percentage}%
                  </p>
                </div>
              )}
              <div className="rounded-2xl bg-navy-900 px-5 py-3 text-center text-white">
                <p className="text-[11px] font-semibold text-electric-300">Overall ATS Score</p>
                <p className="font-display text-3xl font-extrabold">
                  {report.overall_score}
                  <span className="text-sm font-normal text-slate-300">/100</span>
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-electric-500" />
            <span>{report.disclaimer_text}</span>
          </div>

          {/* 6 Category Breakdown */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {report.categories.map((cat) => (
              <div key={cat.category_key} className="rounded-xl border border-slate-200 p-4">
                <div className="flex justify-between text-xs font-bold text-navy-900">
                  <span>{cat.category_name}</span>
                  <span>
                    {cat.earned_score} / {cat.max_score}
                  </span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-gradient-to-r from-navy-700 to-electric-500"
                    style={{ width: `${Math.min(100, cat.percentage)}%` }}
                  />
                </div>
                {cat.findings_summary && (
                  <p className="mt-2 text-xs text-slate-600">{cat.findings_summary}</p>
                )}
              </div>
            ))}
          </div>

          {/* Keywords & Sections */}
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Matched Keywords ({report.matched_keywords.length})
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {report.matched_keywords.length ? (
                  report.matched_keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800"
                    >
                      {kw}
                    </span>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">None detected</p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Missing Keywords ({report.missing_keywords.length})
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {report.missing_keywords.length ? (
                  report.missing_keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900"
                    >
                      {kw}
                    </span>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No keyword gaps flagged</p>
                )}
              </div>
            </div>
          </div>

          {/* Findings Lists */}
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-bold uppercase text-emerald-700">Positive Observations</h3>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                {report.positive_observations.map((item, i) => (
                  <li key={i} className="flex gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-bold uppercase text-amber-700">
                Formatting & Missing Sections
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                {report.missing_sections.map((s, i) => (
                  <li key={`ms-${i}`} className="flex gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5" />
                    <span>Missing section: {s}</span>
                  </li>
                ))}
                {report.formatting_issues.map((f, i) => (
                  <li key={`fi-${i}`} className="flex gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
                {!report.missing_sections.length && !report.formatting_issues.length && (
                  <li className="text-emerald-700">No structural or formatting issues found.</li>
                )}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-bold uppercase text-navy-900">Actionable Recommendations</h3>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                {report.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* AI Commentary */}
          <div className="rounded-xl border border-electric-200 bg-electric-50/40 p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-navy-900 font-bold text-sm">
                <Sparkles className="h-4 w-4 text-electric-500" />
                AI Qualitative Explanation ({report.ai_status})
              </div>
              {report.ai_model_used && (
                <span className="text-[11px] font-medium text-slate-500">
                  Model: {report.ai_model_used}
                </span>
              )}
            </div>
            {report.ai_summary ? (
              <p className="mt-2 text-sm text-slate-700 leading-relaxed">{report.ai_summary}</p>
            ) : (
              <p className="mt-2 text-xs text-slate-600">
                OpenRouter AI feedback is unavailable (no API key configured or service offline). Deterministic ATS scores above are unaffected.
              </p>
            )}
            {report.ai_recommendations?.length > 0 && (
              <ul className="mt-3 list-disc pl-5 space-y-1 text-xs text-slate-700">
                {report.ai_recommendations.map((r, idx) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
