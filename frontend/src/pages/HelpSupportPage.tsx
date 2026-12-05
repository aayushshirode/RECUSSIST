import React, { useEffect, useState } from 'react'
import { CheckCircle2, Cpu, HelpCircle, ShieldCheck } from 'lucide-react'
import { workspaceApi } from '../api/workspace'

export const HelpSupportPage: React.FC = () => {
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; model: string } | null>(null)

  useEffect(() => {
    workspaceApi.getAiStatus().then(setAiStatus).catch(() => null)
  }, [])

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-navy-900">Help & Support</h1>
        <p className="mt-1 text-sm text-slate-600">
          Understand RECUSSIST&apos;s deterministic ATS scoring rubric, AI privacy protections, and
          document workflows.
        </p>
      </div>

      {/* Live Service Diagnostics */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft flex flex-wrap gap-6 items-center justify-between">
        <div className="flex items-center gap-3">
          <Cpu className="h-5 w-5 text-electric-500" />
          <div>
            <p className="text-sm font-bold text-navy-900">AI Writing & Feedback Integration</p>
            <p className="text-xs text-slate-500">
              Model: {aiStatus?.model || 'Configured server-side'} &bull; PII Redaction Active
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            aiStatus?.configured
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {aiStatus?.configured
            ? 'OpenRouter Connected'
            : 'OpenRouter Key Not Set (Deterministic ATS Active)'}
        </span>
      </div>

      {/* Scoring Transparency */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-electric-500" />
          <h2 className="font-display text-lg font-bold text-navy-900">
            How RECUSSIST Calculates Your 100-Point ATS Score
          </h2>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          RECUSSIST never asks an AI model to guess your ATS score. Every score is computed
          deterministically using configurable weights stored on the backend:
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ['Skills & Keyword Relevance (30 pts)', 'Measures technical/domain skills, action verb density, and guards against keyword stuffing.'],
            ['Job Description Alignment (25 pts)', 'Compares required & preferred JD skills, experience cues, and keyword overlap.'],
            ['Resume Structure & Sections (15 pts)', 'Checks presence of Contact Info, Summary, Skills, Education, Experience/Internships, and Projects.'],
            ['Experience & Project Relevance (15 pts)', 'Evaluates quantified achievements (%, counts, metrics) and project/work depth.'],
            ['Formatting & Readability (10 pts)', 'Detects page count, word density, bullet formatting, and table/multi-column ATS parse risks.'],
            ['Contact & Basic Information (5 pts)', 'Verifies name, email, phone, and LinkedIn/GitHub presence.'],
          ].map(([title, desc]) => (
            <div key={title} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <p className="text-xs font-bold text-navy-900">{title}</p>
              <p className="mt-1 text-xs text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* FAQ */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft space-y-4">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-electric-500" />
          <h2 className="font-display text-lg font-bold text-navy-900">Frequently Asked Questions</h2>
        </div>
        <div className="space-y-3 text-sm">
          <div>
            <p className="font-bold text-navy-900">
              Does editing an uploaded resume overwrite my original file?
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Never. RECUSSIST preserves your original uploaded PDF/DOCX in the &quot;Original
              Uploaded&quot; category and saves edits as an &quot;Updated Resume&quot; copy or a
              new immutable version snapshot.
            </p>
          </div>
          <div>
            <p className="font-bold text-navy-900">Is my personal contact info sent to OpenRouter AI?</p>
            <p className="mt-1 text-xs text-slate-600">
              No. Before sending resume text for qualitative critique, RECUSSIST automatically
              redacts your name, email address, phone number, and profile handles server-side.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
