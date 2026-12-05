import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { workspaceApi } from '../api/workspace'
import { extractApiError } from '../api/client'
import { ResumePreviewRenderer } from '../components/templates/ResumePreviewRenderer'
import { useAuth } from '../context/AuthContext'
import type { ResumeSectionPayload, ResumeSummary, ResumeTemplateItem } from '../types'

function createDefaultSections(user: any): ResumeSectionPayload[] {
  return [
    {
      section_type: 'PERSONAL_INFO',
      section_title: 'Personal Information',
      sort_order: 0,
      is_visible: true,
      structured_data: {
        full_name: user?.full_name || '',
        target_role: user?.profile?.target_role || '',
        email: user?.email || '',
        phone: user?.mobile_number || '',
        location: user?.profile?.location || '',
        linkedin: user?.profile?.linkedin_url || '',
        github: user?.profile?.github_url || '',
        portfolio: user?.profile?.portfolio_url || '',
      },
    },
    {
      section_type: 'SUMMARY',
      section_title: 'Professional Summary',
      sort_order: 1,
      is_visible: true,
      structured_data: { text: '' },
    },
    {
      section_type: 'TECHNICAL_SKILLS',
      section_title: 'Technical Skills',
      sort_order: 2,
      is_visible: true,
      structured_data: { items: [] },
    },
    {
      section_type: 'SOFT_SKILLS',
      section_title: 'Soft Skills',
      sort_order: 3,
      is_visible: true,
      structured_data: { items: [] },
    },
    {
      section_type: 'EXPERIENCE',
      section_title: 'Work Experience',
      sort_order: 4,
      is_visible: true,
      structured_data: { items: [] },
    },
    {
      section_type: 'INTERNSHIPS',
      section_title: 'Internships',
      sort_order: 5,
      is_visible: true,
      structured_data: { items: [] },
    },
    {
      section_type: 'PROJECTS',
      section_title: 'Projects',
      sort_order: 6,
      is_visible: true,
      structured_data: { items: [] },
    },
    {
      section_type: 'EDUCATION',
      section_title: 'Education',
      sort_order: 7,
      is_visible: true,
      structured_data: { items: [] },
    },
    {
      section_type: 'CERTIFICATIONS',
      section_title: 'Certifications',
      sort_order: 8,
      is_visible: true,
      structured_data: { items: [] },
    },
    {
      section_type: 'ACHIEVEMENTS',
      section_title: 'Achievements',
      sort_order: 9,
      is_visible: false,
      structured_data: { items: [] },
    },
    {
      section_type: 'LANGUAGES',
      section_title: 'Languages',
      sort_order: 10,
      is_visible: false,
      structured_data: { items: [] },
    },
    {
      section_type: 'ADDITIONAL',
      section_title: 'Additional Information',
      sort_order: 11,
      is_visible: false,
      structured_data: { text: '' },
    },
  ]
}

export const ResumeBuilderPage: React.FC = () => {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const [mode, setMode] = useState<'new' | 'update'>('new')
  const [resumes, setResumes] = useState<ResumeSummary[]>([])
  const [sourceResumeId, setSourceResumeId] = useState<number | ''>('')
  const [sourceCategory, setSourceCategory] = useState<string>('')
  const [templates, setTemplates] = useState<ResumeTemplateItem[]>([])

  const [title, setTitle] = useState('My Professional Resume')
  const [templateKey, setTemplateKey] = useState('modern-professional')
  const [sections, setSections] = useState<ResumeSectionPayload[]>(() => createDefaultSections(user))
  const [changeSummary, setChangeSummary] = useState('Updated resume layout and details')
  const [saveMode, setSaveMode] = useState<'new_version' | 'new_updated_copy'>('new_updated_copy')

  const [saving, setSaving] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // AI Assistant Modal state
  const [aiModal, setAiModal] = useState<{
    open: boolean
    task:
      | 'generate_summary'
      | 'improve_bullet'
      | 'fix_grammar'
      | 'suggest_action_verbs'
      | 'enhance_project'
      | 'rewrite_experience'
      | 'recommend_skills'
    inputText: string
    loading: boolean
    result?: {
      available: boolean
      suggested_text: string
      suggestions_list: string[]
      explanation: string
      notice: string
    }
    onApply?: (text: string) => void
  }>({
    open: false,
    task: 'generate_summary',
    inputText: '',
    loading: false,
  })

  useEffect(() => {
    Promise.all([
      workspaceApi.getTemplates(),
      workspaceApi.listLibraryResumes({ category: 'ALL_ACTIVE' }),
    ])
      .then(([tpls, lib]) => {
        setTemplates(tpls)
        setResumes(lib.items)
        const paramId = Number(searchParams.get('resumeId'))
        if (paramId && lib.items.some((r: ResumeSummary) => r.id === paramId)) {
          setMode('update')
          loadExistingResume(paramId)
        }
      })
      .catch((err) => setErrorMsg(extractApiError(err)))
  }, [])

  const loadExistingResume = async (resumeId: number) => {
    setErrorMsg('')
    try {
      const detail = await workspaceApi.getResumeDetail(resumeId)
      setSourceResumeId(detail.id)
      setSourceCategory(detail.category)
      setTitle(detail.category === 'ORIGINAL_UPLOAD' ? `${detail.title} (Updated)` : detail.title)
      if (detail.template_key) setTemplateKey(detail.template_key)
      setSaveMode(detail.category === 'ORIGINAL_UPLOAD' ? 'new_updated_copy' : 'new_version')

      // Merge loaded sections with all optional builder section templates
      const base = createDefaultSections(user)
      const byType = new Map(detail.sections.map((s) => [s.section_type, s]))
      const merged = [
        ...detail.sections,
        ...base
          .filter((b) => !byType.has(b.section_type))
          .map((b, i) => ({ ...b, sort_order: detail.sections.length + i, is_visible: false })),
      ].map((s, idx) => ({ ...s, sort_order: idx }))
      setSections(merged)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  const switchMode = (nextMode: 'new' | 'update') => {
    setMode(nextMode)
    setErrorMsg('')
    setSuccessMsg('')
    if (nextMode === 'new') {
      setSourceResumeId('')
      setSourceCategory('')
      setTitle('New Resume')
      setSections(createDefaultSections(user))
      setSearchParams({})
    }
  }

  const updateSectionData = (
    secType: ResumeSectionPayload['section_type'],
    updater: (sec: ResumeSectionPayload) => ResumeSectionPayload
  ) => {
    setSections((prev) => prev.map((s) => (s.section_type === secType ? updater(s) : s)))
  }

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 1 || target >= sections.length) return // keep PERSONAL_INFO at index 0
    const copy = [...sections]
    const [item] = copy.splice(index, 1)
    copy.splice(target, 0, item)
    setSections(copy.map((s, idx) => ({ ...s, sort_order: idx })))
  }

  const handleSave = async () => {
    setErrorMsg('')
    setSuccessMsg('')
    setSaving(true)
    try {
      const normalized = sections.map((s, idx) => ({ ...s, sort_order: idx }))
      if (mode === 'new' || !sourceResumeId) {
        const created = await workspaceApi.createBuiltResume({
          title,
          template_key: templateKey,
          sections: normalized,
          change_summary: 'Created in RECUSSIST Builder',
        })
        setSuccessMsg(`Created "${created.title}" in your Resume Library (v1 PDF saved).`)
        setMode('update')
        setSourceResumeId(created.id)
        setSourceCategory(created.category)
        setSaveMode('new_version')
        const lib = await workspaceApi.listLibraryResumes({ category: 'ALL_ACTIVE' })
        setResumes(lib.items)
      } else {
        const updated = await workspaceApi.updateBuiltResume(Number(sourceResumeId), {
          title,
          template_key: templateKey,
          sections: normalized,
          change_summary: changeSummary,
          save_mode: saveMode,
        })
        setSuccessMsg(
          saveMode === 'new_updated_copy'
            ? `Saved new Updated Resume "${updated.title}" without altering original file.`
            : `Saved version v${updated.current_version_no} of "${updated.title}".`
        )
        setSourceResumeId(updated.id)
        setSourceCategory(updated.category)
        const lib = await workspaceApi.listLibraryResumes({ category: 'ALL_ACTIVE' })
        setResumes(lib.items)
      }
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSaving(false)
    }
  }

  const handleDownloadPdf = async () => {
    setExportingPdf(true)
    setErrorMsg('')
    try {
      const blob = await workspaceApi.previewBuilderPdf({
        title,
        template_key: templateKey,
        sections: sections.map((s, idx) => ({ ...s, sort_order: idx })),
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${(title || 'Recussist_Resume').replace(/\s+/g, '_')}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setExportingPdf(false)
    }
  }

  const openAiAssistant = (
    task: typeof aiModal.task,
    initialText: string,
    onApply: (suggested: string) => void
  ) => {
    setAiModal({
      open: true,
      task,
      inputText: initialText,
      loading: false,
      result: undefined,
      onApply,
    })
  }

  const runAiAssistant = async () => {
    if (!aiModal.inputText.trim()) return
    setAiModal((prev) => ({ ...prev, loading: true }))
    const techSkills =
      sections.find((s) => s.section_type === 'TECHNICAL_SKILLS')?.structured_data?.items || []
    const personal =
      sections.find((s) => s.section_type === 'PERSONAL_INFO')?.structured_data || {}
    try {
      const res = await workspaceApi.aiAssist({
        task: aiModal.task,
        input_text: aiModal.inputText,
        target_role: personal.target_role || user?.profile?.target_role || undefined,
        context_skills: techSkills,
      })
      setAiModal((prev) => ({ ...prev, loading: false, result: res }))
    } catch (err) {
      setAiModal((prev) => ({
        ...prev,
        loading: false,
        result: {
          available: false,
          suggested_text: prev.inputText,
          suggestions_list: [],
          explanation: extractApiError(err),
          notice: 'AI request could not complete.',
        },
      }))
    }
  }

  const personal = sections.find((s) => s.section_type === 'PERSONAL_INFO')?.structured_data || {}

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy-900">Resume Builder</h1>
          <p className="text-xs text-slate-500">
            Create from scratch or safely update an existing resume across 4 distinct A4 layouts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              onClick={() => switchMode('new')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'new' ? 'bg-navy-900 text-white' : 'text-slate-600'
              }`}
            >
              Build New Resume
            </button>
            <button
              onClick={() => switchMode('update')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'update' ? 'bg-navy-900 text-white' : 'text-slate-600'
              }`}
            >
              Update Existing Resume
            </button>
          </div>

          <button
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
          >
            {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Export A4 PDF
          </button>

          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-electric-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-navy-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {mode === 'new' ? 'Save New Resume' : 'Save Revision'}
          </button>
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

      {/* Existing Resume Picker & Template Selector */}
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft md:grid-cols-12">
        {mode === 'update' && (
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-700">
              Import Existing Resume
            </label>
            <select
              value={sourceResumeId}
              onChange={(e) => e.target.value && loadExistingResume(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">-- Select saved resume --</option>
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} ({r.category.replace('_', ' ')} • v{r.current_version_no})
                </option>
              ))}
            </select>
            {sourceResumeId && (
              <div className="mt-2 space-y-1">
                <select
                  value={saveMode}
                  onChange={(e) => setSaveMode(e.target.value as any)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="new_updated_copy">
                    Save as New Updated Resume (preserves original separately)
                  </option>
                  {sourceCategory !== 'ORIGINAL_UPLOAD' && (
                    <option value="new_version">
                      Save as New Version on Same Document
                    </option>
                  )}
                </select>
              </div>
            )}
          </div>
        )}

        <div className={mode === 'update' ? 'md:col-span-4' : 'md:col-span-6'}>
          <label className="block text-xs font-semibold text-slate-700">Resume Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
          {mode === 'update' && (
            <input
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              placeholder="Revision summary note"
              className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
          )}
        </div>

        <div className={mode === 'update' ? 'md:col-span-4' : 'md:col-span-6'}>
          <label className="block text-xs font-semibold text-slate-700">
            Select Template Layout (4 Distinct A4 Templates)
          </label>
          <select
            value={templateKey}
            onChange={(e) => setTemplateKey(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium"
          >
            {templates.map((t) => (
              <option key={t.template_key} value={t.template_key}>
                {t.name} ({t.category_tag})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split: Left Editor / Right Live A4 Preview */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left Editor */}
        <div className="xl:col-span-6 space-y-4">
          {sections.map((sec, idx) => (
            <div
              key={sec.section_type}
              className={`rounded-2xl border bg-white p-5 shadow-soft transition ${
                sec.is_visible ? 'border-slate-200' : 'border-dashed border-slate-300 opacity-70'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <span className="font-display text-sm font-bold text-navy-900">
                  {sec.section_title}
                </span>
                <div className="flex items-center gap-1.5">
                  {idx > 0 && (
                    <>
                      <button
                        onClick={() => moveSection(idx, -1)}
                        title="Move Up"
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => moveSection(idx, 1)}
                        title="Move Down"
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          updateSectionData(sec.section_type, (s) => ({
                            ...s,
                            is_visible: !s.is_visible,
                          }))
                        }
                        title={sec.is_visible ? 'Hide section' : 'Show section'}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        {sec.is_visible ? (
                          <>
                            <Eye className="h-3 w-3 text-electric-500" /> Visible
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" /> Hidden
                          </>
                        )}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {sec.is_visible && (
                <div className="mt-3 space-y-3">
                  {sec.section_type === 'PERSONAL_INFO' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        ['full_name', 'Full Name'],
                        ['target_role', 'Target Role / Headline'],
                        ['email', 'Email'],
                        ['phone', 'Phone'],
                        ['location', 'City, Country'],
                        ['linkedin', 'LinkedIn URL'],
                        ['github', 'GitHub URL'],
                        ['portfolio', 'Portfolio URL'],
                      ].map(([fieldKey, label]) => (
                        <div key={fieldKey}>
                          <label className="block text-[11px] font-semibold text-slate-600">
                            {label}
                          </label>
                          <input
                            value={personal[fieldKey] || ''}
                            onChange={(e) =>
                              updateSectionData('PERSONAL_INFO', (s) => ({
                                ...s,
                                structured_data: { ...s.structured_data, [fieldKey]: e.target.value },
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {(sec.section_type === 'SUMMARY' || sec.section_type === 'ADDITIONAL') && (
                    <div>
                      <div className="flex justify-end mb-1.5">
                        {sec.section_type === 'SUMMARY' && (
                          <button
                            type="button"
                            onClick={() =>
                              openAiAssistant(
                                'generate_summary',
                                sec.structured_data?.text ||
                                  `Role: ${personal.target_role || user?.profile?.specialization || 'Software Engineer'}`,
                                (suggested) =>
                                  updateSectionData('SUMMARY', (s) => ({
                                    ...s,
                                    structured_data: { text: suggested },
                                    plain_text: suggested,
                                  }))
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-electric-50 px-2.5 py-1 text-[11px] font-semibold text-electric-500 hover:bg-electric-100"
                          >
                            <Sparkles className="h-3 w-3" /> AI Summary Assistant
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={3}
                        value={sec.structured_data?.text || ''}
                        onChange={(e) =>
                          updateSectionData(sec.section_type, (s) => ({
                            ...s,
                            structured_data: { text: e.target.value },
                            plain_text: e.target.value,
                          }))
                        }
                        placeholder="Write concise, factual career overview..."
                        className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                      />
                    </div>
                  )}

                  {(sec.section_type === 'TECHNICAL_SKILLS' ||
                    sec.section_type === 'SOFT_SKILLS' ||
                    sec.section_type === 'LANGUAGES') && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] text-slate-500">Comma-separated entries</span>
                        {sec.section_type === 'TECHNICAL_SKILLS' && (
                          <button
                            type="button"
                            onClick={() =>
                              openAiAssistant(
                                'recommend_skills',
                                (sec.structured_data?.items || []).join(', ') ||
                                  personal.target_role ||
                                  'Python, React',
                                (suggested) => {
                                  const items = suggested
                                    .split(',')
                                    .map((x) => x.trim())
                                    .filter(Boolean)
                                  updateSectionData('TECHNICAL_SKILLS', (s) => ({
                                    ...s,
                                    structured_data: { items },
                                    plain_text: items.join(', '),
                                  }))
                                }
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-electric-50 px-2.5 py-1 text-[11px] font-semibold text-electric-500"
                          >
                            <Sparkles className="h-3 w-3" /> AI Skill Ideas
                          </button>
                        )}
                      </div>
                      <input
                        value={(sec.structured_data?.items || []).join(', ')}
                        onChange={(e) => {
                          const arr = e.target.value
                            .split(',')
                            .map((t) => t.trim())
                            .filter(Boolean)
                          updateSectionData(sec.section_type, (s) => ({
                            ...s,
                            structured_data: { items: arr },
                            plain_text: arr.join(', '),
                          }))
                        }}
                        placeholder="e.g., Python, FastAPI, React, Oracle SQL"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                  )}

                  {sec.section_type === 'EDUCATION' && (
                    <div className="space-y-3">
                      {(sec.structured_data?.items || []).map((edu: any, i: number) => (
                        <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <input
                              placeholder="Degree / Diploma"
                              value={edu.degree || ''}
                              onChange={(e) => {
                                const items = [...(sec.structured_data?.items || [])]
                                items[i] = { ...items[i], degree: e.target.value }
                                updateSectionData('EDUCATION', (s) => ({
                                  ...s,
                                  structured_data: { items },
                                }))
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <input
                              placeholder="Institution"
                              value={edu.institution || ''}
                              onChange={(e) => {
                                const items = [...(sec.structured_data?.items || [])]
                                items[i] = { ...items[i], institution: e.target.value }
                                updateSectionData('EDUCATION', (s) => ({
                                  ...s,
                                  structured_data: { items },
                                }))
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <input
                              placeholder="Years (e.g., 2023 - 2026)"
                              value={edu.year || ''}
                              onChange={(e) => {
                                const items = [...(sec.structured_data?.items || [])]
                                items[i] = { ...items[i], year: e.target.value }
                                updateSectionData('EDUCATION', (s) => ({
                                  ...s,
                                  structured_data: { items },
                                }))
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <div className="flex gap-2">
                              <input
                                placeholder="CGPA / %"
                                value={edu.grade || ''}
                                onChange={(e) => {
                                  const items = [...(sec.structured_data?.items || [])]
                                  items[i] = { ...items[i], grade: e.target.value }
                                  updateSectionData('EDUCATION', (s) => ({
                                    ...s,
                                    structured_data: { items },
                                  }))
                                }}
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                              <button
                                onClick={() => {
                                  const items = (sec.structured_data?.items || []).filter(
                                    (_: any, idx: number) => idx !== i
                                  )
                                  updateSectionData('EDUCATION', (s) => ({
                                    ...s,
                                    structured_data: { items },
                                  }))
                                }}
                                className="text-red-500 hover:text-red-700 p-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateSectionData('EDUCATION', (s) => ({
                            ...s,
                            structured_data: {
                              items: [
                                ...(s.structured_data?.items || []),
                                { degree: '', institution: '', year: '', grade: '' },
                              ],
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-electric-500"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Education Entry
                      </button>
                    </div>
                  )}

                  {(sec.section_type === 'EXPERIENCE' || sec.section_type === 'INTERNSHIPS') && (
                    <div className="space-y-3">
                      {(sec.structured_data?.items || []).map((item: any, i: number) => (
                        <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                          <div className="grid gap-2 sm:grid-cols-3">
                            <input
                              placeholder="Role / Title"
                              value={item.title || item.role || ''}
                              onChange={(e) => {
                                const items = [...(sec.structured_data?.items || [])]
                                items[i] = { ...items[i], title: e.target.value, role: e.target.value }
                                updateSectionData(sec.section_type, (s) => ({
                                  ...s,
                                  structured_data: { items },
                                }))
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <input
                              placeholder="Company / Organization"
                              value={item.company || item.organization || ''}
                              onChange={(e) => {
                                const items = [...(sec.structured_data?.items || [])]
                                items[i] = {
                                  ...items[i],
                                  company: e.target.value,
                                  organization: e.target.value,
                                }
                                updateSectionData(sec.section_type, (s) => ({
                                  ...s,
                                  structured_data: { items },
                                }))
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <div className="flex gap-1.5">
                              <input
                                placeholder="Duration"
                                value={item.duration || ''}
                                onChange={(e) => {
                                  const items = [...(sec.structured_data?.items || [])]
                                  items[i] = { ...items[i], duration: e.target.value }
                                  updateSectionData(sec.section_type, (s) => ({
                                    ...s,
                                    structured_data: { items },
                                  }))
                                }}
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                              <button
                                onClick={() => {
                                  const items = (sec.structured_data?.items || []).filter(
                                    (_: any, idx: number) => idx !== i
                                  )
                                  updateSectionData(sec.section_type, (s) => ({
                                    ...s,
                                    structured_data: { items },
                                  }))
                                }}
                                className="text-red-500 p-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <textarea
                            rows={3}
                            placeholder="One achievement bullet per line"
                            value={(item.bullets || []).join('\n')}
                            onChange={(e) => {
                              const items = [...(sec.structured_data?.items || [])]
                              items[i] = { ...items[i], bullets: e.target.value.split('\n') }
                              updateSectionData(sec.section_type, (s) => ({
                                ...s,
                                structured_data: { items },
                              }))
                            }}
                            className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              openAiAssistant(
                                'rewrite_experience',
                                (item.bullets || []).join('\n'),
                                (suggested) => {
                                  const items = [...(sec.structured_data?.items || [])]
                                  items[i] = {
                                    ...items[i],
                                    bullets: suggested
                                      .split('\n')
                                      .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
                                      .filter(Boolean),
                                  }
                                  updateSectionData(sec.section_type, (s) => ({
                                    ...s,
                                    structured_data: { items },
                                  }))
                                }
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-electric-500"
                          >
                            <Sparkles className="h-3 w-3" /> Improve Bullets with AI
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateSectionData(sec.section_type, (s) => ({
                            ...s,
                            structured_data: {
                              items: [
                                ...(s.structured_data?.items || []),
                                { title: '', company: '', duration: '', bullets: [''] },
                              ],
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-electric-500"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add {sec.section_title} Entry
                      </button>
                    </div>
                  )}

                  {sec.section_type === 'PROJECTS' && (
                    <div className="space-y-3">
                      {(sec.structured_data?.items || []).map((proj: any, i: number) => (
                        <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <input
                              placeholder="Project Name"
                              value={proj.name || ''}
                              onChange={(e) => {
                                const items = [...(sec.structured_data?.items || [])]
                                items[i] = { ...items[i], name: e.target.value }
                                updateSectionData('PROJECTS', (s) => ({
                                  ...s,
                                  structured_data: { items },
                                }))
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <div className="flex gap-1.5">
                              <input
                                placeholder="Tech Stack (comma-separated)"
                                value={(proj.tech_stack || []).join(', ')}
                                onChange={(e) => {
                                  const items = [...(sec.structured_data?.items || [])]
                                  items[i] = {
                                    ...items[i],
                                    tech_stack: e.target.value.split(',').map((t) => t.trim()).filter(Boolean),
                                  }
                                  updateSectionData('PROJECTS', (s) => ({
                                    ...s,
                                    structured_data: { items },
                                  }))
                                }}
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                              <button
                                onClick={() => {
                                  const items = (sec.structured_data?.items || []).filter(
                                    (_: any, idx: number) => idx !== i
                                  )
                                  updateSectionData('PROJECTS', (s) => ({
                                    ...s,
                                    structured_data: { items },
                                  }))
                                }}
                                className="text-red-500 p-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <textarea
                            rows={2}
                            placeholder="Project outcomes & bullet points (one per line)"
                            value={(proj.bullets || []).join('\n')}
                            onChange={(e) => {
                              const items = [...(sec.structured_data?.items || [])]
                              items[i] = { ...items[i], bullets: e.target.value.split('\n') }
                              updateSectionData('PROJECTS', (s) => ({
                                ...s,
                                structured_data: { items },
                              }))
                            }}
                            className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              openAiAssistant(
                                'enhance_project',
                                `${proj.name || ''}: ${(proj.bullets || []).join(' ')}`,
                                (suggested) => {
                                  const items = [...(sec.structured_data?.items || [])]
                                  items[i] = {
                                    ...items[i],
                                    bullets: suggested
                                      .split('\n')
                                      .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
                                      .filter(Boolean),
                                  }
                                  updateSectionData('PROJECTS', (s) => ({
                                    ...s,
                                    structured_data: { items },
                                  }))
                                }
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-electric-500"
                          >
                            <Sparkles className="h-3 w-3" /> Enhance Project Description
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateSectionData('PROJECTS', (s) => ({
                            ...s,
                            structured_data: {
                              items: [
                                ...(s.structured_data?.items || []),
                                { name: '', tech_stack: [], link: '', bullets: [''] },
                              ],
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-electric-500"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Project
                      </button>
                    </div>
                  )}

                  {(sec.section_type === 'CERTIFICATIONS' || sec.section_type === 'ACHIEVEMENTS') && (
                    <textarea
                      rows={3}
                      placeholder="One entry per line"
                      value={(sec.structured_data?.items || [])
                        .map((item: any) =>
                          typeof item === 'string'
                            ? item
                            : [item.name, item.issuer, item.year].filter(Boolean).join(' - ')
                        )
                        .join('\n')}
                      onChange={(e) => {
                        const lines = e.target.value.split('\n').filter(Boolean)
                        const items =
                          sec.section_type === 'CERTIFICATIONS'
                            ? lines.map((l) => ({ name: l, issuer: '', year: '' }))
                            : lines
                        updateSectionData(sec.section_type, (s) => ({
                          ...s,
                          structured_data: { items },
                          plain_text: lines.join('\n'),
                        }))
                      }}
                      className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                    />
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Right Live A4 Preview */}
        <div className="xl:col-span-6">
          <div className="sticky top-6 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-900">
                <FilePlus2 className="h-4 w-4 text-electric-500" /> Live A4 Resume Preview ({templateKey})
              </span>
              <span className="text-[11px] text-slate-500">ATS-Friendly Layout</span>
            </div>
            <ResumePreviewRenderer templateKey={templateKey} sections={sections} />
          </div>
        </div>
      </div>

      {/* AI Content Assistant Modal (Review-before-Apply) */}
      {aiModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 font-display text-lg font-bold text-navy-900">
                <Sparkles className="h-5 w-5 text-electric-500" />
                AI Resume Writing Assistant
              </div>
              <button
                onClick={() => setAiModal((p) => ({ ...p, open: false }))}
                className="text-xs font-semibold text-slate-500 hover:text-navy-900"
              >
                Close
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Your Factual Draft / Notes (PII redacted before sending)
              </label>
              <textarea
                rows={4}
                value={aiModal.inputText}
                onChange={(e) => setAiModal((p) => ({ ...p, inputText: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
            </div>

            <button
              onClick={runAiAssistant}
              disabled={aiModal.loading}
              className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              {aiModal.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Generate Suggestion
            </button>

            {aiModal.result && (
              <div className="rounded-xl border border-electric-200 bg-electric-50/40 p-4 space-y-3">
                <p className="text-xs font-bold text-navy-900">{aiModal.result.notice}</p>
                <div className="rounded-lg bg-white p-3 text-sm text-slate-800 border border-slate-200 whitespace-pre-line">
                  {aiModal.result.suggested_text}
                </div>
                <p className="text-xs text-slate-600">{aiModal.result.explanation}</p>
                {aiModal.result.available && aiModal.onApply && (
                  <button
                    onClick={() => {
                      aiModal.onApply!(aiModal.result!.suggested_text)
                      setAiModal((p) => ({ ...p, open: false }))
                    }}
                    className="rounded-lg bg-electric-500 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700"
                  >
                    Accept & Apply to Resume
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
